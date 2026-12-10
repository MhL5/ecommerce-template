import type { Category, Product, ProductSpec } from "@/features/products/types";
import type { Prisma } from "@/prisma/generated/client";

/** Everything `toProduct` reads. */
const productInclude = {
  brand: true,
  category: true,
  images: { where: { variantId: null }, orderBy: { position: "asc" } },
  options: {
    where: { isActive: true },
    orderBy: { position: "asc" },
    include: {
      values: { where: { isActive: true }, orderBy: { position: "asc" } },
    },
  },
  variants: {
    where: { isActive: true },
    orderBy: { position: "asc" },
    include: { optionValues: { include: { value: true } } },
  },
  attributeValues: {
    where: { variantId: null },
    orderBy: { position: "asc" },
    include: { attribute: true, option: true },
  },
} satisfies Prisma.ProductInclude;

type ProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>;
type AttributeValueRow = ProductRow["attributeValues"][number];

function specValue(row: AttributeValueRow) {
  if (row.valueText !== null) return row.valueText;
  if (row.valueNumber !== null)
    return [row.valueNumber.toString(), row.attribute.unit]
      .filter(Boolean)
      .join(" ");
  if (row.valueBoolean !== null) return row.valueBoolean ? "Yes" : "No";
  return row.option?.value ?? "";
}

/** Multiselect attributes have one row per option; they become one spec. */
function toSpecs(rows: AttributeValueRow[]): ProductSpec[] {
  const specs = new Map<string, ProductSpec>();
  for (const row of rows) {
    const value = specValue(row);
    const existing = specs.get(row.attributeId);
    if (existing) existing.value = `${existing.value}, ${value}`;
    else specs.set(row.attributeId, { label: row.attribute.name, value });
  }
  return [...specs.values()];
}

/** Filterable Attribute values by slug, for listing filters. */
function toFacetValues(rows: AttributeValueRow[]): Product["facetValues"] {
  const values: Product["facetValues"] = {};
  for (const row of rows) {
    const { slug, isFilterable } = row.attribute;
    if (!isFilterable) continue;
    if (row.valueNumber !== null) {
      values[slug] = Number(row.valueNumber.toString());
      continue;
    }
    const value =
      row.valueBoolean !== null
        ? row.valueBoolean
          ? "yes"
          : "no"
        : (row.valueText ?? row.option?.value);
    if (value === undefined) continue;
    const list = values[slug];
    values[slug] = Array.isArray(list) ? [...list, value] : [value];
  }
  return values;
}

/**
 * The shop's view of a product. Price and sale price come from the default
 * variant; stock is the sum over active variants. Options and variants are
 * only set for products that actually vary, and only offer the values some
 * active variant has: deactivated combinations can't be picked or bought.
 */
function toProduct(row: ProductRow): Product {
  const main =
    row.variants.find((variant) => variant.isDefault) ?? row.variants[0];
  const product: Product = {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand?.name ?? "",
    categoryId: row.category?.slug ?? "",
    description: row.description,
    highlights: row.highlights,
    specs: toSpecs(row.attributeValues),
    price: main?.price ?? 0,
    rating: Number(row.ratingAverage),
    reviewCount: row.reviewCount,
    stock: row.variants.reduce((sum, variant) => sum + variant.stock, 0),
    images: row.images.map((image) => image.url),
    imageAlts: row.images.map((image) => image.alt),
    tags: row.tags,
    featured: row.featured,
    createdAt: (row.publishedAt ?? row.createdAt).toISOString(),
    facetValues: toFacetValues(row.attributeValues),
  };
  if (main?.compareAtPrice != null)
    product.compareAtPrice = main.compareAtPrice;
  if (main?.sku) product.sku = main.sku;

  if (row.options.length > 0) {
    const sold = new Set(
      row.variants.flatMap((variant) =>
        variant.optionValues.map((entry) => entry.optionValueId),
      ),
    );
    product.options = row.options.map((option) => ({
      name: option.name,
      values: option.values
        .filter((value) => sold.has(value.id))
        .map((value) =>
          value.swatch
            ? { value: value.value, swatch: value.swatch }
            : { value: value.value },
        ),
    }));
    product.variants = row.variants.map((variant) => ({
      price: variant.price,
      ...(variant.compareAtPrice != null
        ? { compareAtPrice: variant.compareAtPrice }
        : {}),
      id: variant.id,
      title: variant.title,
      values: row.options.map(
        (option) =>
          variant.optionValues.find((entry) => entry.optionId === option.id)
            ?.value.value ?? "",
      ),
      sku: variant.sku ?? "",
      stock: variant.stock,
    }));
  }
  return product;
}

function toCategory(
  row: Prisma.CategoryGetPayload<{
    include: { _count: { select: { products: true } } };
  }>,
): Category {
  return {
    id: row.slug,
    name: row.name,
    description: row.description ?? "",
    image: row.image ?? "",
    productCount: row._count.products,
  };
}

export { productInclude, toCategory, toProduct, type ProductRow };
