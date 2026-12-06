import { CategoryGrid } from "@/features/home/components/CategoryGrid";
import { Hero } from "@/features/home/components/Hero";
import { ProductSection } from "@/features/home/components/ProductSection";
import { PromoBanner } from "@/features/home/components/PromoBanner";
import { ValueProps } from "@/features/home/components/ValueProps";
import {
  getFeaturedProducts,
  getNewArrivals,
} from "@/features/products/server/queries";
import { productsHref } from "@/features/products/utils/query";

export default async function HomePage() {
  const [featured, newArrivals] = await Promise.all([
    getFeaturedProducts(8),
    getNewArrivals(4),
  ]);

  return (
    <>
      <Hero />
      <ValueProps />
      <CategoryGrid />
      <ProductSection
        title="Featured"
        description="Customer favourites and staff picks."
        href="/products"
        products={featured}
      />
      <PromoBanner />
      <ProductSection
        title="New arrivals"
        description="The latest additions to the shop."
        href={productsHref({ sort: "newest" })}
        products={newArrivals}
      />
    </>
  );
}
