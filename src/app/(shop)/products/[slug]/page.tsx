import { PageContainer } from "@/features/layout/components/PageContainer";
import { ProductDetail } from "@/features/products/components/detail/ProductDetail";
import { ProductDetailSkeleton } from "@/features/products/components/detail/ProductDetailSkeleton";
import {
  getProductBySlug,
  getProducts,
} from "@/features/products/server/queries";
import type { Metadata } from "next";
import { Suspense } from "react";

type Params = PageProps<"/products/[slug]">["params"];

/** Products that exist at build time are prerendered; newer ones render on first visit. */
export async function generateStaticParams() {
  return (await getProducts()).map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/products/[slug]">): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return { title: "Product not found" };

  return {
    title: product.name,
    description: product.description,
    openGraph: { images: product.images.slice(0, 1) },
  };
}

/** Awaits the route params, so it sits inside Suspense for instant navigation. */
async function ProductContent({ params }: { params: Params }) {
  const { slug } = await params;
  return <ProductDetail slug={slug} />;
}

export default function ProductPage({ params }: PageProps<"/products/[slug]">) {
  return (
    <PageContainer className="py-8 sm:py-10">
      <Suspense fallback={<ProductDetailSkeleton />}>
        <ProductContent params={params} />
      </Suspense>
    </PageContainer>
  );
}
