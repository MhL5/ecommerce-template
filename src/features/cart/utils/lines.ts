import type { CartLineKey } from "@/features/cart/types";
import type { Product } from "@/features/products/types";
import { getLineStock } from "@/features/products/utils/product";

/** Per-line cap, on top of the variant's stock. */
const MAX_QUANTITY_PER_LINE = 10;

/** Stable string for React keys. */
function lineKeyOf(key: CartLineKey) {
  return key.variantId ? `${key.productId}:${key.variantId}` : key.productId;
}

/** Most units of one product (variant) a cart line may hold. */
function maxQuantityFor(
  product: Pick<Product, "stock" | "variants">,
  variantId: string | undefined,
) {
  return Math.min(getLineStock(product, variantId), MAX_QUANTITY_PER_LINE);
}

export { lineKeyOf, MAX_QUANTITY_PER_LINE, maxQuantityFor };
