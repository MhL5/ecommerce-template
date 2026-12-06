import { clientEnv } from "@/env/clientEnv";
import { getCategories, getProducts } from "@/features/products/server/queries";
import { productsHref } from "@/features/products/utils/query";
import type { MetadataRoute } from "next";

const base = clientEnv.NEXT_PUBLIC_FRONTEND_DOMAIN;

/** Public shop pages only; account, checkout and admin are left out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts(),
  ]);
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/products`, changeFrequency: "daily", priority: 0.9 },
    ...categories.map((category) => ({
      url: `${base}${productsHref({ categories: [category.id] })}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...products.map((product) => ({
      url: `${base}/products/${product.slug}`,
      // Cached with the catalogue, so the file stays static between edits.
      lastModified: product.createdAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
