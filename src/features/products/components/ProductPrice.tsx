import type { Product } from "@/features/products/types";
import { isOnSale } from "@/features/products/utils/product";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

type ProductPriceProps = {
  product: Pick<Product, "price" | "compareAtPrice"> &
    Partial<Pick<Product, "variants">>;
  size?: "default" | "lg";
  className?: string;
};

function ProductPrice({
  product,
  size = "default",
  className,
}: ProductPriceProps) {
  // Listings show a range when variants are priced differently.
  const prices = product.variants?.map((variant) => variant.price) ?? [];
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (prices.length > 1 && min !== max)
    return (
      <div className={cn("flex items-baseline gap-2", className)}>
        <span
          className={cn(
            "font-semibold tabular-nums",
            size === "lg" && "text-2xl",
          )}
        >
          {formatPrice(min)} – {formatPrice(max)}
        </span>
      </div>
    );

  return (
    <div className={cn("flex items-baseline gap-2", className)}>
      <span
        className={cn(
          "font-semibold tabular-nums",
          size === "lg" && "text-2xl",
        )}
      >
        {formatPrice(product.price)}
      </span>
      {isOnSale(product) && product.compareAtPrice && (
        <span
          className={cn(
            "text-muted-foreground tabular-nums line-through",
            size === "default" && "text-sm",
          )}
        >
          <span className="sr-only">Was </span>
          {formatPrice(product.compareAtPrice)}
        </span>
      )}
    </div>
  );
}

export { ProductPrice };
