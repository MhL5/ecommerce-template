import type { Product } from "@/features/products/types";

/**
 * An Option as the admin edits it. Inactive Options and Option Values were
 * removed from the Product but are kept for the deactivated Variants that
 * still use them; adding one back by name reuses it.
 */
type AdminOption = {
  id: string;
  name: string;
  isActive: boolean;
  values: { id: string; value: string; isActive: boolean }[];
};

/** Every Variant of a Product, deactivated ones included. */
type AdminVariant = {
  id: string;
  title: string;
  /** The Option Value ids of its combination; none for a Default Variant. */
  valueIds: string[];
  sku: string | null;
  /** Integer cents. */
  price: number;
  compareAtPrice: number | null;
  stock: number;
  isActive: boolean;
};

/** A product as the shop shows it, plus what the admin form edits. */
type AdminProduct = Product & {
  variantSetup: { options: AdminOption[]; variants: AdminVariant[] };
};

export type { AdminOption, AdminProduct, AdminVariant };
