import { clientEnv } from "@/env/clientEnv";
import type { AdminImage } from "@/features/admin/types";
import {
  type ImageContentType,
  MAX_PRODUCT_IMAGES,
  isProductImageKey,
  productImageKey,
  sameIds,
  withCoverFirst,
} from "@/features/admin/utils/product-images";
import { deleteObject, presignUpload } from "@/lib/s3-client";
import { db } from "@/prisma/db";
import type { Prisma } from "@/prisma/generated/client";

/*
 * A Product's gallery: its images without a Variant, in `position` order.
 * The first is the cover. Files go straight from the browser to the bucket
 * through a presigned URL; these functions sign that URL and keep the rows.
 */

/** An image uploaded before its Product was created. */
type NewProductImage = { key: string; alt: string };

type ImageResult =
  | { ok: true; images: AdminImage[] }
  | { ok: false; reason: "not-found" | "invalid-key" | "too-many" | "stale" };

/** Where the bucket serves `key` from. */
function imageUrl(key: string) {
  const base = clientEnv.NEXT_PUBLIC_IMAGES_BASE_URL;
  if (!base)
    throw new Error(
      "Image upload isn't configured: set NEXT_AWS_BUCKET and NEXT_PUBLIC_IMAGES_BASE_URL.",
    );
  return `${base}/${key}`;
}

/** The bucket key behind an uploaded image's URL; `null` for other hosts. */
function imageKeyOf(url: string) {
  const base = clientEnv.NEXT_PUBLIC_IMAGES_BASE_URL;
  if (!base) return null;
  const prefix = `${base}/`;
  return url.startsWith(prefix) ? url.slice(prefix.length) : null;
}

const galleryWhere = (productId: string) => ({ productId, variantId: null });

function toAdminImage(row: { id: string; url: string; alt: string }) {
  return { id: row.id, url: row.url, alt: row.alt };
}

async function readGallery(tx: Prisma.TransactionClient, productId: string) {
  const rows = await tx.productImage.findMany({
    where: galleryWhere(productId),
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
  return rows.map(toAdminImage);
}

/** Writes `position` 0, 1, … in the order of `ids`. */
async function savePositions(tx: Prisma.TransactionClient, ids: string[]) {
  for (const [position, id] of ids.entries())
    await tx.productImage.update({ where: { id }, data: { position } });
}

/** A Product the admin can still edit (not archived). */
function findProduct(tx: Prisma.TransactionClient, id: string) {
  return tx.product.findFirst({
    where: { id, status: { not: "archived" } },
    select: { id: true, name: true },
  });
}

/**
 * Signs an upload for one image of `productId`, or of a Product not created
 * yet (`null`). `null` when the Product doesn't exist.
 */
async function presignProductImage(input: {
  productId: string | null;
  contentType: ImageContentType;
  size: number;
}) {
  if (input.productId && !(await findProduct(db, input.productId))) return null;
  const key = productImageKey(
    input.productId,
    input.contentType,
    crypto.randomUUID(),
  );
  const uploadUrl = await presignUpload({
    key,
    contentType: input.contentType,
    contentLength: input.size,
  });
  return {
    key,
    url: imageUrl(key),
    uploadUrl,
    /** Send exactly these with the `PUT`; they are part of the signature. */
    headers: { "Content-Type": input.contentType },
  };
}

/** Image rows for a new Product, in gallery order; blank alt → its name. */
function newProductImages(images: NewProductImage[], productName: string) {
  return images.map((image, position) => ({
    url: imageUrl(image.key),
    alt: image.alt.trim() || productName,
    position,
  }));
}

/** Records an uploaded image at the end of the gallery. */
async function addProductImage(input: {
  productId: string;
  key: string;
  alt?: string | undefined;
}): Promise<ImageResult> {
  if (!isProductImageKey(input.key, input.productId))
    return { ok: false, reason: "invalid-key" };
  return db.$transaction(async (tx) => {
    const product = await findProduct(tx, input.productId);
    if (!product) return { ok: false, reason: "not-found" };
    const count = await tx.productImage.count({
      where: galleryWhere(product.id),
    });
    if (count >= MAX_PRODUCT_IMAGES) return { ok: false, reason: "too-many" };
    await tx.productImage.create({
      data: {
        productId: product.id,
        url: imageUrl(input.key),
        alt: input.alt?.trim() || product.name,
        position: count,
      },
    });
    return { ok: true, images: await readGallery(tx, product.id) };
  });
}

/** Puts the gallery in the order of `imageIds`, which must list every image. */
async function reorderProductImages(input: {
  productId: string;
  imageIds: string[];
}): Promise<ImageResult> {
  return db.$transaction(async (tx) => {
    const product = await findProduct(tx, input.productId);
    if (!product) return { ok: false, reason: "not-found" };
    const current = await readGallery(tx, product.id);
    if (
      !sameIds(
        current.map((image) => image.id),
        input.imageIds,
      )
    )
      return { ok: false, reason: "stale" };
    await savePositions(tx, input.imageIds);
    return { ok: true, images: await readGallery(tx, product.id) };
  });
}

/** Makes the image its Product's cover: first, the rest keep their order. */
async function setProductCover(imageId: string): Promise<ImageResult> {
  return db.$transaction(async (tx) => {
    const image = await tx.productImage.findFirst({
      where: { id: imageId, variantId: null },
      select: { productId: true },
    });
    if (!image || !(await findProduct(tx, image.productId)))
      return { ok: false, reason: "not-found" };
    const current = await readGallery(tx, image.productId);
    await savePositions(
      tx,
      withCoverFirst(
        current.map((entry) => entry.id),
        imageId,
      ),
    );
    return { ok: true, images: await readGallery(tx, image.productId) };
  });
}

/** Changes an image's alt text; blank → the Product's name. */
async function setProductImageAlt(
  imageId: string,
  alt: string,
): Promise<ImageResult> {
  return db.$transaction(async (tx) => {
    const image = await tx.productImage.findFirst({
      where: { id: imageId, variantId: null },
      select: { productId: true },
    });
    const product = image && (await findProduct(tx, image.productId));
    if (!product) return { ok: false, reason: "not-found" };
    await tx.productImage.update({
      where: { id: imageId },
      data: { alt: alt.trim() || product.name },
    });
    return { ok: true, images: await readGallery(tx, product.id) };
  });
}

/**
 * Deletes the image row, then (best effort) its object in the bucket. A
 * failed bucket delete is logged and leaves an orphaned object, never an
 * error: the image is already gone from the shop. Objects another row still
 * points at (or not in our bucket, like seeded photos) are kept.
 */
async function deleteProductImage(imageId: string): Promise<ImageResult> {
  const result = await db.$transaction(async (tx) => {
    const image = await tx.productImage.findFirst({
      where: { id: imageId, variantId: null },
    });
    if (!image || !(await findProduct(tx, image.productId))) return null;
    await tx.productImage.delete({ where: { id: image.id } });
    const rest = await readGallery(tx, image.productId);
    await savePositions(
      tx,
      rest.map((entry) => entry.id),
    );
    const shared = await tx.productImage.count({ where: { url: image.url } });
    return { images: rest, url: image.url, shared: shared > 0 };
  });
  if (!result) return { ok: false, reason: "not-found" };

  const key = imageKeyOf(result.url);
  if (key && !result.shared) {
    try {
      await deleteObject(key);
    } catch (error) {
      // eslint-disable-next-line no-console -- best effort, keep going
      console.error(`Couldn't delete image object ${key}`, error);
    }
  }
  return { ok: true, images: result.images };
}

export {
  addProductImage,
  deleteProductImage,
  imageKeyOf,
  imageUrl,
  newProductImages,
  presignProductImage,
  reorderProductImages,
  setProductCover,
  setProductImageAlt,
  toAdminImage,
  type ImageResult,
  type NewProductImage,
};
