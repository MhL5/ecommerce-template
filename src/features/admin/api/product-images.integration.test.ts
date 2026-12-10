import { clientEnv } from "@/env/clientEnv";
import { productInclude, toProduct } from "@/features/products/server/mappers";
import { deleteObject, presignUpload } from "@/lib/s3-client";
import { db } from "@/prisma/db";
import {
  createCategory,
  createProduct,
  createUser,
} from "@/test/integration/factories";
import { ORPCError, call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { adminRouter } from "./router";

// The signed-in user the procedures see.
const signedIn = vi.hoisted(() => ({
  user: null as { id: string; role: string } | null,
}));
vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: async () => (signedIn.user ? { user: signedIn.user } : null),
    },
  },
}));

// Never talk to a real bucket.
vi.mock("@/lib/s3-client", () => ({
  presignUpload: vi.fn(
    async ({ key }: { key: string }) =>
      `https://bucket.example.test/${key}?X-Amz-Signature=test`,
  ),
  deleteObject: vi.fn(async () => {}),
}));

const context = { headers: new Headers(), source: "internal" as const };
const images = adminRouter.products.images;
const base = clientEnv.NEXT_PUBLIC_IMAGES_BASE_URL!;

/** A key `presign` could have returned for the product (or a new one). */
const keyFor = (productId: string | null) =>
  `products/${productId ?? "new"}/${crypto.randomUUID()}.webp`;

let productId: string;
let productName: string;

beforeEach(async () => {
  vi.mocked(presignUpload).mockClear();
  vi.mocked(deleteObject).mockReset().mockResolvedValue(undefined);
  signedIn.user = {
    id: (await createUser({ role: "admin" })).id,
    role: "admin",
  };
  const { product } = await createProduct();
  productId = product.id;
  productName = product.name;
});

/** Adds `count` images; returns the gallery. */
async function addImages(count: number) {
  let gallery: { id: string; url: string; alt: string }[] = [];
  for (let n = 0; n < count; n++)
    gallery = await call(
      images.add,
      { productId, key: keyFor(productId), alt: `photo ${n + 1}` },
      { context },
    );
  return gallery;
}

async function rejection(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (error: unknown) => error,
  );
  expect(error).toBeInstanceOf(ORPCError);
  return error as ORPCError<string, unknown>;
}

describe("admin.products.images.presign", () => {
  it("signs an upload under the product's folder", async () => {
    const upload = await call(
      images.presign,
      { productId, contentType: "image/png", size: 2048 },
      { context },
    );

    expect(upload.key).toMatch(
      new RegExp(`^products/${productId}/[0-9a-f-]{36}\\.png$`),
    );
    expect(upload.url).toBe(`${base}/${upload.key}`);
    expect(upload.uploadUrl).toContain(upload.key);
    expect(upload.headers).toEqual({ "Content-Type": "image/png" });
    expect(presignUpload).toHaveBeenCalledWith({
      key: upload.key,
      contentType: "image/png",
      contentLength: 2048,
    });
  });

  it("uses the `new` folder while the product is being created", async () => {
    const upload = await call(
      images.presign,
      { contentType: "image/jpeg", size: 10 },
      { context },
    );
    expect(upload.key).toMatch(/^products\/new\/[0-9a-f-]{36}\.jpg$/);
  });

  it("rejects other file types and files over 5 MB", async () => {
    expect(
      (
        await rejection(
          call(
            images.presign,
            // @ts-expect-error -- not an accepted type
            { productId, contentType: "image/gif", size: 10 },
            { context },
          ),
        )
      ).code,
    ).toBe("BAD_REQUEST");
    expect(
      (
        await rejection(
          call(
            images.presign,
            { productId, contentType: "image/png", size: 5 * 1024 * 1024 + 1 },
            { context },
          ),
        )
      ).code,
    ).toBe("BAD_REQUEST");
    expect(presignUpload).not.toHaveBeenCalled();
  });

  it("is NOT_FOUND for an unknown product", async () => {
    const error = await rejection(
      call(
        images.presign,
        { productId: crypto.randomUUID(), contentType: "image/png", size: 10 },
        { context },
      ),
    );
    expect(error.code).toBe("NOT_FOUND");
  });

  it("is only for admins", async () => {
    signedIn.user = { id: (await createUser()).id, role: "user" };
    const error = await rejection(
      call(
        images.presign,
        { productId, contentType: "image/png", size: 10 },
        { context },
      ),
    );
    expect(error.code).toBe("FORBIDDEN");
  });
});

describe("admin.products.images.add", () => {
  it("records uploads in order, with the product name as default alt", async () => {
    const first = keyFor(productId);
    const second = keyFor(null);
    await call(images.add, { productId, key: first }, { context });
    const gallery = await call(
      images.add,
      { productId, key: second, alt: "  Side view " },
      { context },
    );

    expect(gallery.map(({ url, alt }) => ({ url, alt }))).toEqual([
      { url: `${base}/${first}`, alt: productName },
      { url: `${base}/${second}`, alt: "Side view" },
    ]);
    const rows = await db.productImage.findMany({
      where: { productId },
      orderBy: { position: "asc" },
    });
    expect(rows.map((row) => row.position)).toEqual([0, 1]);
  });

  it("rejects a key another product's upload made", async () => {
    const { product: other } = await createProduct();
    const error = await rejection(
      call(images.add, { productId, key: keyFor(other.id) }, { context }),
    );
    expect(error.code).toBe("BAD_REQUEST");
    expect(await db.productImage.count()).toBe(0);
  });

  it("allows at most 12 images", async () => {
    await addImages(12);
    const error = await rejection(
      call(images.add, { productId, key: keyFor(productId) }, { context }),
    );
    expect(error.code).toBe("CONFLICT");
  });
});

describe("admin.products.images.reorder and setCover", () => {
  it("saves the new order", async () => {
    const [a, b, c] = await addImages(3);
    const gallery = await call(
      images.reorder,
      { productId, imageIds: [c!.id, a!.id, b!.id] },
      { context },
    );
    expect(gallery.map((image) => image.id)).toEqual([c!.id, a!.id, b!.id]);
  });

  it("refuses an order that doesn't list exactly the product's images", async () => {
    const [a, b] = await addImages(2);
    for (const imageIds of [
      [a!.id],
      [a!.id, a!.id],
      [b!.id, a!.id, crypto.randomUUID()],
    ]) {
      const error = await rejection(
        call(images.reorder, { productId, imageIds }, { context }),
      );
      expect(error.code).toBe("CONFLICT");
    }
  });

  it("makes an image the cover and keeps the others' order", async () => {
    const [a, b, c] = await addImages(3);
    const gallery = await call(images.setCover, { id: c!.id }, { context });
    expect(gallery.map((image) => image.id)).toEqual([c!.id, a!.id, b!.id]);

    // The shop shows the same order, cover first.
    const product = toProduct(
      await db.product.findUniqueOrThrow({
        where: { id: productId },
        include: productInclude,
      }),
    );
    expect(product.images).toEqual([c!.url, a!.url, b!.url]);
    expect(product.imageAlts).toEqual(["photo 3", "photo 1", "photo 2"]);
  });
});

describe("admin.products.images.setAlt", () => {
  it("saves alt text; blank falls back to the product name", async () => {
    const [image] = await addImages(1);
    expect(
      await call(images.setAlt, { id: image!.id, alt: "Front" }, { context }),
    ).toMatchObject([{ id: image!.id, alt: "Front" }]);
    expect(
      await call(images.setAlt, { id: image!.id, alt: "   " }, { context }),
    ).toMatchObject([{ id: image!.id, alt: productName }]);
  });
});

describe("admin.products.images.delete", () => {
  it("deletes the row, closes the gap and deletes the bucket object", async () => {
    const [a, b, c] = await addImages(3);
    const gallery = await call(images.delete, { id: b!.id }, { context });

    expect(gallery.map((image) => image.id)).toEqual([a!.id, c!.id]);
    const rows = await db.productImage.findMany({
      where: { productId },
      orderBy: { position: "asc" },
    });
    expect(rows.map((row) => [row.id, row.position])).toEqual([
      [a!.id, 0],
      [c!.id, 1],
    ]);
    expect(deleteObject).toHaveBeenCalledWith(b!.url.slice(base.length + 1));
  });

  it("still deletes the row when the bucket delete fails", async () => {
    vi.mocked(deleteObject).mockRejectedValue(new Error("bucket down"));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const [a] = await addImages(1);

    await expect(
      call(images.delete, { id: a!.id }, { context }),
    ).resolves.toEqual([]);
    expect(await db.productImage.count()).toBe(0);
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });

  it("leaves images that aren't in the bucket alone", async () => {
    const row = await db.productImage.create({
      data: {
        productId,
        url: "https://images.pexels.com/photos/1/photo.jpeg",
        alt: "",
      },
    });
    await call(images.delete, { id: row.id }, { context });
    expect(deleteObject).not.toHaveBeenCalled();
  });

  it("is NOT_FOUND for an unknown image", async () => {
    const error = await rejection(
      call(images.delete, { id: crypto.randomUUID() }, { context }),
    );
    expect(error.code).toBe("NOT_FOUND");
  });
});

describe("admin.products.create with images", () => {
  const fields = (categoryId: string) => ({
    name: "Linen shirt",
    brand: "Acme",
    categoryId,
    description: "A light shirt for hot summer days.",
    featured: false,
    tags: [],
    highlights: [],
    options: [],
    variants: [
      {
        values: [],
        sku: null,
        price: 100_000,
        compareAtPrice: null,
        stock: 3,
        isActive: true,
      },
    ],
  });

  it("records the uploaded images in order, cover first", async () => {
    const category = await createCategory({
      image: "https://images.pexels.com/photos/2/c.jpeg",
    });
    const first = keyFor(null);
    const second = keyFor(null);
    const created = await call(
      adminRouter.products.create,
      {
        ...fields(category.slug),
        images: [
          { key: first, alt: "" },
          { key: second, alt: "Back" },
        ],
      },
      { context },
    );

    expect(created.images).toEqual([`${base}/${first}`, `${base}/${second}`]);
    expect(created.gallery.map((image) => image.alt)).toEqual([
      "Linen shirt",
      "Back",
    ]);
  });

  it("no longer copies the category's image when there are none", async () => {
    const category = await createCategory({
      image: "https://images.pexels.com/photos/2/c.jpeg",
    });
    const created = await call(
      adminRouter.products.create,
      fields(category.slug),
      { context },
    );
    expect(created.images).toEqual([]);
  });

  it("rejects keys that weren't uploaded for a new product", async () => {
    const category = await createCategory();
    const error = await rejection(
      call(
        adminRouter.products.create,
        {
          ...fields(category.slug),
          images: [{ key: keyFor(productId), alt: "" }],
        },
        { context },
      ),
    );
    expect(error.code).toBe("BAD_REQUEST");
  });
});
