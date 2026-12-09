import { productInclude, toProduct } from "@/features/products/server/mappers";
import { db } from "@/prisma/db";
import type { Prisma } from "@/prisma/generated/client";

type ProductFields = {
  name: string;
  brand: string;
  /** Category slug. */
  categoryId: string;
  description: string;
  /** Toman; applies to every variant. */
  price: number;
  /** Toman, or `null` to take the product off sale. */
  compareAtPrice: number | null;
  /** Units for products without options. */
  stock: number;
  featured: boolean;
  tags: string[];
  highlights: string[];
};

type ProductUpdate = Partial<ProductFields> & {
  /** Units per variant, for products with options. */
  variantStock?: { id: string; stock: number }[];
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

/** A product slug no other product (including archived ones) uses. */
async function uniqueSlug(tx: Prisma.TransactionClient, name: string) {
  const base = slugify(name) || "product";
  const taken = new Set(
    (
      await tx.product.findMany({
        where: { slug: { startsWith: base } },
        select: { slug: true },
      })
    ).map((row) => row.slug),
  );
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** The brand row for a name, created on first use. */
async function brandId(tx: Prisma.TransactionClient, name: string) {
  const slug = slugify(name) || "brand";
  const brand = await tx.brand.upsert({
    where: { slug },
    create: { slug, name: name.trim() },
    update: {},
  });
  return brand.id;
}

async function categoryBySlug(tx: Prisma.TransactionClient, slug: string) {
  return tx.category.findUnique({ where: { slug } });
}

async function readProduct(tx: Prisma.TransactionClient, id: string) {
  return toProduct(
    await tx.product.findUniqueOrThrow({
      where: { id },
      include: productInclude,
    }),
  );
}

/** Products the admin manages: everything except archived (deleted) ones. */
async function listAdminProducts() {
  const rows = await db.product.findMany({
    where: { status: { not: "archived" } },
    include: productInclude,
    orderBy: { createdAt: "asc" },
  });
  return rows.map(toProduct);
}

/** A new, live product with one default variant and the category's image. */
async function createProduct(fields: ProductFields) {
  return db.$transaction(async (tx) => {
    const category = await categoryBySlug(tx, fields.categoryId);
    if (!category) return null;
    const now = new Date();
    const product = await tx.product.create({
      data: {
        slug: await uniqueSlug(tx, fields.name),
        name: fields.name,
        brandId: await brandId(tx, fields.brand),
        categoryId: category.id,
        description: fields.description,
        highlights: fields.highlights,
        tags: fields.tags,
        featured: fields.featured,
        status: "active",
        publishedAt: now,
        variants: {
          create: {
            price: fields.price,
            compareAtPrice: fields.compareAtPrice,
            stock: fields.stock,
            isDefault: true,
          },
        },
        images: category.image
          ? { create: { url: category.image, alt: fields.name } }
          : undefined,
      },
    });
    return readProduct(tx, product.id);
  });
}

/** Applies the given fields; `null` when the product (or category) doesn't exist. */
async function updateProduct(id: string, update: ProductUpdate) {
  return db.$transaction(async (tx) => {
    const existing = await tx.product.findFirst({
      where: { id, status: { not: "archived" } },
      include: { _count: { select: { options: true } } },
    });
    if (!existing) return null;

    let categoryId: string | undefined;
    if (update.categoryId !== undefined) {
      const category = await categoryBySlug(tx, update.categoryId);
      if (!category) return null;
      categoryId = category.id;
    }

    await tx.product.update({
      where: { id },
      data: {
        ...(update.name !== undefined ? { name: update.name } : {}),
        ...(update.brand !== undefined
          ? { brandId: await brandId(tx, update.brand) }
          : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(update.description !== undefined
          ? { description: update.description }
          : {}),
        ...(update.highlights ? { highlights: update.highlights } : {}),
        ...(update.tags ? { tags: update.tags } : {}),
        ...(update.featured !== undefined ? { featured: update.featured } : {}),
      },
    });

    if (update.price !== undefined || update.compareAtPrice !== undefined)
      await tx.productVariant.updateMany({
        where: { productId: id },
        data: {
          ...(update.price !== undefined ? { price: update.price } : {}),
          ...(update.compareAtPrice !== undefined
            ? { compareAtPrice: update.compareAtPrice }
            : {}),
        },
      });

    if (existing._count.options === 0 && update.stock !== undefined)
      await tx.productVariant.updateMany({
        where: { productId: id, isDefault: true },
        data: { stock: update.stock },
      });

    for (const variant of update.variantStock ?? [])
      await tx.productVariant.updateMany({
        where: { id: variant.id, productId: id },
        data: { stock: variant.stock },
      });

    return readProduct(tx, id);
  });
}

/**
 * Archives the product: it leaves the shop, carts and wishlists, while past
 * orders keep their snapshot and link.
 */
async function archiveProduct(id: string) {
  const { count } = await db.product.updateMany({
    where: { id, status: { not: "archived" } },
    data: { status: "archived", featured: false },
  });
  if (count > 0) {
    await db.wishlistItem.deleteMany({ where: { productId: id } });
    await db.cartItem.deleteMany({ where: { variant: { productId: id } } });
  }
  return count > 0;
}

export {
  archiveProduct,
  createProduct,
  listAdminProducts,
  updateProduct,
  type ProductFields,
};
