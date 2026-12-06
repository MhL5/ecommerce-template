import { QuickAddButton } from "@/features/cart/components/QuickAddButton";
import { ProductCard } from "@/features/products/components/ProductCard";
import type { Product } from "@/features/products/types";
import { WishlistButton } from "@/features/wishlist/components/WishlistButton";
import { cn } from "@/lib/utils";

type ProductGridProps = {
  products: Product[];
  /** Number of leading images to load eagerly (above the fold). */
  priorityCount?: number;
  className?: string;
};

/** Product cards with quick-add and wishlist actions. */
function ProductGrid({
  products,
  priorityCount = 0,
  className,
}: ProductGridProps) {
  return (
    <ul
      className={cn(
        "grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4",
        className,
      )}
    >
      {products.map((product, index) => (
        <li key={product.id} className="flex">
          <ProductCard
            product={product}
            action={<QuickAddButton product={product} />}
            imageAction={<WishlistButton product={product} variant="overlay" />}
            priority={index < priorityCount}
            className="w-full"
          />
        </li>
      ))}
    </ul>
  );
}

export { ProductGrid };
