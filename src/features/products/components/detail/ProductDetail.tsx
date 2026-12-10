import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Link } from "@/components/ui/link";
import { SectionHeading } from "@/features/home/components/SectionHeading";
import { ProductGrid } from "@/features/products/components/ProductGrid";
import { ProductBreadcrumb } from "@/features/products/components/detail/ProductBreadcrumb";
import { ProductGallery } from "@/features/products/components/detail/ProductGallery";
import { ProductInfo } from "@/features/products/components/detail/ProductInfo";
import { ProductPurchase } from "@/features/products/components/detail/ProductPurchase";
import { ProductTabs } from "@/features/products/components/detail/ProductTabs";
import {
  getCategoryById,
  getProductBySlug,
  getProductReviews,
  getRelatedProducts,
} from "@/features/products/server/queries";
import { productsHref } from "@/features/products/utils/query";
import { WishlistButton } from "@/features/wishlist/components/WishlistButton";
import { PackageRemoveIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

function ProductUnavailable() {
  return (
    <Empty className="py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <HugeiconsIcon icon={PackageRemoveIcon} strokeWidth={2} />
        </EmptyMedia>
        <EmptyTitle>This product isn’t available</EmptyTitle>
        <EmptyDescription>
          It may have been removed from the shop, or the link is wrong.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button nativeButton={false} render={<Link href="/products" />}>
          Browse products
        </Button>
      </EmptyContent>
    </Empty>
  );
}

/** Reads the product, its reviews and related products from the catalogue. */
async function ProductDetail({ slug }: { slug: string }) {
  const product = await getProductBySlug(slug);
  if (!product) return <ProductUnavailable />;

  const [reviews, category, related] = await Promise.all([
    getProductReviews(product.id),
    getCategoryById(product.categoryId),
    getRelatedProducts(product, 4),
  ]);

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-col gap-6">
        <ProductBreadcrumb product={product} category={category} />
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <ProductGallery
            images={product.images}
            alts={product.imageAlts}
            name={product.name}
            soldOut={product.stock <= 0}
          />
          <ProductInfo product={product}>
            <div className="flex flex-col gap-3">
              <ProductPurchase product={product} />
              <WishlistButton product={product} className="sm:w-fit" />
            </div>
          </ProductInfo>
        </div>
      </div>
      <ProductTabs product={product} reviews={reviews} />
      <section className="flex flex-col gap-6">
        <SectionHeading
          title="You may also like"
          href={productsHref({ categories: [product.categoryId] })}
          linkLabel={category ? `More ${category.name}` : "View all"}
        />
        <ProductGrid products={related} />
      </section>
    </div>
  );
}

export { ProductDetail };
