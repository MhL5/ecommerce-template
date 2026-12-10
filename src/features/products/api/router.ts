import {
  getCategories,
  getFeaturedProducts,
  getNewArrivals,
  getProductBySlug,
  getProductListing,
  getProductReviews,
  getProducts,
  getRelatedProducts,
} from "@/features/products/server/queries";
import { SORT_OPTIONS } from "@/features/products/utils/query";
import { publicProcedure } from "@/lib/orpc/base";
import { openapi } from "@orpc/openapi";
import { z } from "zod";

const sortValues = SORT_OPTIONS.map((option) => option.value) as [
  (typeof SORT_OPTIONS)[number]["value"],
  ...(typeof SORT_OPTIONS)[number]["value"][],
];

const productQuerySchema = z.object({
  q: z.string().max(200).default(""),
  categories: z.array(z.string()).default([]),
  brands: z.array(z.string()).default([]),
  /** Toman. */
  minPrice: z.number().int().nonnegative().nullable().default(null),
  maxPrice: z.number().int().nonnegative().nullable().default(null),
  minRating: z.number().min(0).max(5).nullable().default(null),
  inStock: z.boolean().default(false),
  onSale: z.boolean().default(false),
  /** By Attribute slug: accepted values, or one `min..max` for numbers. */
  attributes: z
    .record(z.string().max(80), z.array(z.string().max(200)).max(50))
    .default({}),
  sort: z.enum(sortValues).default("featured"),
  page: z.number().int().positive().default(1),
});

const limit = z.object({ limit: z.number().int().min(1).max(48).default(8) });

/** Public, cached catalogue reads (see `products/server/queries.ts`). */
const catalogRouter = {
  categories: publicProcedure
    .meta(openapi({ method: "GET", path: "/catalog/categories" }))
    .handler(() => getCategories()),

  products: publicProcedure
    .meta(openapi({ method: "GET", path: "/catalog/products" }))
    .handler(() => getProducts()),

  featured: publicProcedure
    .meta(openapi({ method: "GET", path: "/catalog/featured" }))
    .input(limit)
    .handler(({ input }) => getFeaturedProducts(input.limit)),

  newArrivals: publicProcedure
    .meta(openapi({ method: "GET", path: "/catalog/new-arrivals" }))
    .input(limit)
    .handler(({ input }) => getNewArrivals(input.limit)),

  /** Search, filters, sort and pagination, plus facet counts for the sidebar. */
  search: publicProcedure
    .meta(openapi({ method: "POST", path: "/catalog/search" }))
    .input(productQuerySchema)
    .handler(({ input }) => getProductListing(input)),

  bySlug: publicProcedure
    .meta(openapi({ method: "GET", path: "/catalog/products/{slug}" }))
    .input(z.object({ slug: z.string().min(1) }))
    .handler(async ({ input, errors }) => {
      const product = await getProductBySlug(input.slug);
      if (!product) throw errors.NOT_FOUND();
      return product;
    }),

  related: publicProcedure
    .meta(openapi({ method: "GET", path: "/catalog/products/{slug}/related" }))
    .input(z.object({ slug: z.string().min(1) }).extend(limit.shape))
    .handler(async ({ input, errors }) => {
      const product = await getProductBySlug(input.slug);
      if (!product) throw errors.NOT_FOUND();
      return getRelatedProducts(product, input.limit);
    }),

  reviews: publicProcedure
    .meta(
      openapi({ method: "GET", path: "/catalog/products/{productId}/reviews" }),
    )
    .input(z.object({ productId: z.uuid() }))
    .handler(({ input }) => getProductReviews(input.productId)),
};

export { catalogRouter };
