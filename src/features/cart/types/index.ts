import type { Product, ProductVariant } from "@/features/products/types";

/** Identifies a cart line: a product, plus the variant for products with options. */
type CartLineKey = {
  productId: string;
  variantId?: string;
};

type CartLine = CartLineKey & {
  quantity: number;
};

/** A cart line joined with its catalogue product. */
type CartItem = CartLine & {
  product: Product;
  variant?: ProductVariant;
  /** The variant's current price, in cents. */
  unitPrice: number;
  /** `unitPrice * quantity`, in cents. */
  lineTotal: number;
};

/** The shopper's cart as the API returns it. */
type Cart = {
  items: CartItem[];
  /** Units across all lines. */
  count: number;
  /** Cents. */
  subtotal: number;
};

export type { Cart, CartItem, CartLine, CartLineKey };
