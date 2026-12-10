import {
  type ImageResult,
  addProductImage,
  deleteProductImage,
  presignProductImage,
  reorderProductImages,
  setProductCover,
  setProductImageAlt,
} from "@/features/admin/server/product-images";
import {
  IMAGE_CONTENT_TYPES,
  MAX_IMAGE_BYTES,
  MAX_PRODUCT_IMAGES,
  isProductImageKey,
} from "@/features/admin/utils/product-images";
import { revalidateCatalog } from "@/features/products/server/revalidate";
import { adminProcedure } from "@/lib/orpc/base";
import { openapi } from "@orpc/openapi";
import { z } from "zod";

const alt = z.string().max(200);

/** Images uploaded for a Product that `products.create` is about to create. */
const newProductImagesInput = z
  .array(
    z.object({
      key: z
        .string()
        .refine((key) => isProductImageKey(key, null), "Unknown image"),
      alt,
    }),
  )
  .max(MAX_PRODUCT_IMAGES);

/** The gallery after a change, or the matching oRPC error. */
function galleryOrThrow(
  result: ImageResult,
  errors: {
    NOT_FOUND: () => Error;
    BAD_REQUEST: (options: { message: string }) => Error;
    CONFLICT: (options: { message: string }) => Error;
  },
) {
  if (result.ok) {
    revalidateCatalog();
    return result.images;
  }
  switch (result.reason) {
    case "not-found":
      throw errors.NOT_FOUND();
    case "invalid-key":
      throw errors.BAD_REQUEST({ message: "Unknown image upload" });
    case "too-many":
      throw errors.CONFLICT({
        message: `A product can have at most ${MAX_PRODUCT_IMAGES} images`,
      });
    case "stale":
      throw errors.CONFLICT({
        message: "The images changed in the meantime. Reopen the product.",
      });
  }
}

/**
 * A Product's gallery. Uploading is two calls: `presign` returns a URL the
 * browser `PUT`s the file to, then `add` records it. Every other call
 * returns the gallery in its new order (the first image is the cover).
 */
const productImages = {
  presign: adminProcedure
    .meta(openapi({ method: "POST", path: "/admin/products/images/presign" }))
    .input(
      z.object({
        /** Omit while the Product is being created. */
        productId: z.uuid().optional(),
        contentType: z.enum(IMAGE_CONTENT_TYPES, {
          error: "Use a JPEG, PNG, WebP or AVIF image",
        }),
        size: z
          .number()
          .int()
          .positive()
          .max(MAX_IMAGE_BYTES, { error: "Images can be at most 5 MB" }),
      }),
    )
    .handler(async ({ input, errors }) => {
      const upload = await presignProductImage({
        productId: input.productId ?? null,
        contentType: input.contentType,
        size: input.size,
      });
      if (!upload) throw errors.NOT_FOUND();
      return upload;
    }),

  add: adminProcedure
    .meta(
      openapi({ method: "POST", path: "/admin/products/{productId}/images" }),
    )
    .input(
      z.object({ productId: z.uuid(), key: z.string(), alt: alt.optional() }),
    )
    .handler(async ({ input, errors }) =>
      galleryOrThrow(await addProductImage(input), errors),
    ),

  reorder: adminProcedure
    .meta(
      openapi({
        method: "POST",
        path: "/admin/products/{productId}/images/order",
      }),
    )
    .input(
      z.object({
        productId: z.uuid(),
        imageIds: z.array(z.uuid()).max(MAX_PRODUCT_IMAGES),
      }),
    )
    .handler(async ({ input, errors }) =>
      galleryOrThrow(await reorderProductImages(input), errors),
    ),

  setCover: adminProcedure
    .meta(
      openapi({ method: "POST", path: "/admin/products/images/{id}/cover" }),
    )
    .input(z.object({ id: z.uuid() }))
    .handler(async ({ input, errors }) =>
      galleryOrThrow(await setProductCover(input.id), errors),
    ),

  setAlt: adminProcedure
    .meta(openapi({ method: "PATCH", path: "/admin/products/images/{id}" }))
    .input(z.object({ id: z.uuid(), alt }))
    .handler(async ({ input, errors }) =>
      galleryOrThrow(await setProductImageAlt(input.id, input.alt), errors),
    ),

  delete: adminProcedure
    .meta(openapi({ method: "DELETE", path: "/admin/products/images/{id}" }))
    .input(z.object({ id: z.uuid() }))
    .handler(async ({ input, errors }) =>
      galleryOrThrow(await deleteProductImage(input.id), errors),
    ),
};

export { newProductImagesInput, productImages };
