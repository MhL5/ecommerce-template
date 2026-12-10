import type { FilterOptions } from "@/features/products/components/listing/ProductFilters";
import type {
  Category,
  CategoryId,
  FilterableAttribute,
  Product,
  ProductQuery,
  ProductQueryResult,
} from "@/features/products/types";
import { knownAttributeFilters } from "@/features/products/utils/attribute-filters";
import {
  getAttributeFacets,
  getFacetCounts,
  runProductQuery,
} from "@/features/products/utils/query";
import type { ProductReviewSummary } from "@/features/reviews/types";
import { db } from "@/prisma/db";
import { cacheLife, cacheTag } from "next/cache";

import { productInclude, toCategory, toProduct } from "./mappers";

/**
 * Public catalogue reads. Everything a shopper sees is cached under
 * `CATALOG_TAG`; admin edits, moderation and checkout (stock) revalidate it.
 * Server components call these directly; the `catalog.*` procedures wrap them.
 */
const CATALOG_TAG = "catalog";

/** Every active product with options, variants, images and specs. */
async function getProducts(): Promise<Product[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");

  const rows = await db.product.findMany({
    where: { status: "active" },
    include: productInclude,
    orderBy: { createdAt: "asc" },
  });
  return rows.map(toProduct);
}

/** Active categories, with how many active products each has. */
async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");

  const rows = await db.category.findMany({
    where: { isActive: true },
    // Same order as the admin list.
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    include: {
      _count: { select: { products: { where: { status: "active" } } } },
    },
  });
  return rows.map(toCategory);
}

/** Attributes shown as listing filters, in display order. */
async function getFilterableAttributes(): Promise<FilterableAttribute[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");

  const rows = await db.attribute.findMany({
    where: { isFilterable: true },
    orderBy: [{ position: "asc" }, { name: "asc" }],
    include: { options: { orderBy: { position: "asc" } } },
  });
  return rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    type: row.type,
    unit: row.unit,
    options: row.options.map((option) => option.value),
  }));
}

/**
 * The query with only the Attribute filters that apply today (see
 * `knownAttributeFilters`).
 */
async function withKnownAttributes(query: ProductQuery): Promise<ProductQuery> {
  const attributes = knownAttributeFilters(
    query.attributes,
    await getFilterableAttributes(),
  );
  return { ...query, attributes };
}

async function getCategoryById(id: CategoryId) {
  return (await getCategories()).find((category) => category.id === id);
}

async function getProductBySlug(slug: string) {
  return (await getProducts()).find((product) => product.slug === slug);
}

async function getFeaturedProducts(limit = 8) {
  return (await getProducts())
    .filter((product) => product.featured)
    .slice(0, limit);
}

async function getNewArrivals(limit = 8) {
  return [...(await getProducts())]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/** In-stock products with a sale price. */
async function getDeals(limit = 8) {
  return (await getProducts())
    .filter(
      (product) => product.compareAtPrice !== undefined && product.stock > 0,
    )
    .slice(0, limit);
}

/** Same category first, then products sharing a tag. */
async function getRelatedProducts(product: Product, limit = 4) {
  const others = (await getProducts()).filter(
    (other) => other.id !== product.id,
  );
  const sameCategory = others.filter(
    (other) => other.categoryId === product.categoryId,
  );
  const sharedTag = others.filter(
    (other) =>
      other.categoryId !== product.categoryId &&
      other.tags.some((tag) => product.tags.includes(tag)),
  );
  return [...sameCategory, ...sharedTag].slice(0, limit);
}

async function getBrands() {
  return [...new Set((await getProducts()).map((p) => p.brand))]
    .filter(Boolean)
    .sort();
}

/**
 * One page of the listing plus the filter sidebar. The catalogue is small
 * and cached, so filtering, facets and sorting run over the cached list.
 */
async function getProductListing(
  rawQuery: ProductQuery,
): Promise<{ result: ProductQueryResult; options: FilterOptions }> {
  const [products, categories, attributes, query] = await Promise.all([
    getProducts(),
    getCategories(),
    getFilterableAttributes(),
    withKnownAttributes(rawQuery),
  ]);
  const facets = getFacetCounts(products, query);
  const maxPrice = Math.max(0, ...products.map((product) => product.price));

  return {
    result: runProductQuery(products, query),
    options: {
      categories: categories.map(({ id, name }) => ({ id, name })),
      brands: await getBrands(),
      categoryCounts: Object.fromEntries(facets.categories),
      brandCounts: Object.fromEntries(facets.brands),
      attributes: getAttributeFacets(products, query, attributes),
      // Whole $50 steps keep the slider labels tidy.
      priceRange: {
        min: 0,
        max: Math.ceil(maxPrice / 1_000_000) * 1_000_000,
      },
    },
  };
}

/** Published reviews, newest first, with the product's cached rating. */
async function getProductReviews(
  productId: string,
): Promise<ProductReviewSummary> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");

  const product = await db.product.findUnique({
    where: { id: productId },
    select: {
      ratingAverage: true,
      reviewCount: true,
      reviews: {
        where: { status: "published" },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!product) return { reviews: [], rating: 0, reviewCount: 0 };

  return {
    reviews: product.reviews.map((review) => ({
      id: review.id,
      author: review.authorName,
      rating: review.rating,
      title: review.title,
      body: review.body,
      date: review.createdAt.toISOString(),
      isVerifiedPurchase: review.isVerifiedPurchase,
    })),
    rating: Number(product.ratingAverage),
    reviewCount: product.reviewCount,
  };
}

export {
  CATALOG_TAG,
  getBrands,
  getCategories,
  getCategoryById,
  getDeals,
  getFeaturedProducts,
  getFilterableAttributes,
  getNewArrivals,
  getProductBySlug,
  getProductListing,
  getProductReviews,
  getProducts,
  getRelatedProducts,
  withKnownAttributes,
};
