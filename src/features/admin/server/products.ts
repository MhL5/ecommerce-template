import { replaceProductAttributeValues } from "@/features/admin/server/attributes";
import {
  type NewProductImage,
  newProductImages,
} from "@/features/admin/server/product-images";
import {
  type OptionInput,
  type VariantInput,
  adminProductInclude,
  saveVariants,
  toAdminProduct,
} from "@/features/admin/server/variants";
import type { AttributeValueRow } from "@/features/admin/utils/attribute-values";
import { db } from "@/prisma/db";
import type { Prisma } from "@/prisma/generated/client";

type ProductFields = {
  name: string;
  brand: string;
  /** Category slug. */
  categoryId: string;
  description: string;
  featured: boolean;
  tags: string[];
  highlights: string[];
  /** The Product's Options; none for a product sold as one Default Variant. */
  options: OptionInput[];
  /** One per combination of the options' values. Prices (Toman) are per Variant. */
  variants: VariantInput[];
  /** Checked Attribute values; left out to keep the current ones. */
  attributes?: AttributeValueRow[] | undefined;
};

/** Options and variants are saved together, or not at all. */
type ProductUpdate = Partial<ProductFields>;

/** Saving up to 100 Variants is one query each, so allow more than 5 s. */
const VARIANT_SAVE_TIMEOUT = { timeout: 20_000 };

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
  return toAdminProduct(
    await tx.product.findUniqueOrThrow({
      where: { id },
      include: adminProductInclude,
    }),
  );
}

/** Products the admin manages: everything except archived (deleted) ones. */
async function listAdminProducts() {
  const rows = await db.product.findMany({
    where: { status: { not: "archived" } },
    include: adminProductInclude,
    orderBy: { createdAt: "asc" },
  });
  return rows.map(toAdminProduct);
}

/**
 * A new, live product with its Variants and the images uploaded for it (the
 * first is the cover). Without images the shop shows a placeholder.
 */
async function createProduct(
  fields: ProductFields & { images?: NewProductImage[] | undefined },
) {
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
        images: {
          create: newProductImages(fields.images ?? [], fields.name),
        },
      },
    });
    await saveVariants(tx, product.id, fields.options, fields.variants);
    if (fields.attributes)
      await replaceProductAttributeValues(tx, product.id, fields.attributes);
    return readProduct(tx, product.id);
  }, VARIANT_SAVE_TIMEOUT);
}

/** Applies the given fields; `null` when the product (or category) doesn't exist. */
async function updateProduct(id: string, update: ProductUpdate) {
  return db.$transaction(async (tx) => {
    const existing = await tx.product.findFirst({
      where: { id, status: { not: "archived" } },
      select: { id: true },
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

    if (update.options && update.variants)
      await saveVariants(tx, id, update.options, update.variants);
    if (update.attributes)
      await replaceProductAttributeValues(tx, id, update.attributes);

    return readProduct(tx, id);
  }, VARIANT_SAVE_TIMEOUT);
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
