/** A category as the admin manages it (mirrors the `category` table). */
type AdminCategory = {
  id: string;
  slug: string;
  name: string;
  description: string;
  /** Image URL, or empty. */
  image: string;
  /** Hidden categories leave the shop's menus and category tiles. */
  isActive: boolean;
  /** Display order in the shop, from 0. */
  position: number;
  /** Products (not deleted) in the category. */
  productCount: number;
};

type AdminCategoryInput = Omit<
  AdminCategory,
  "id" | "position" | "productCount"
>;

/** A brand as the admin manages it (mirrors the `brand` table). */
type AdminBrand = {
  id: string;
  slug: string;
  name: string;
  description: string;
  /** Logo URL, or empty. */
  logo: string;
  /** Products (not deleted) of the brand. */
  productCount: number;
};

type AdminBrandInput = Omit<AdminBrand, "id" | "productCount">;

/** A Shipping Method as the admin manages it (mirrors `shipping_method`). */
type AdminShippingMethod = {
  id: string;
  /** Stable key checkout uses, e.g. "standard". Fixed once created. */
  code: string;
  name: string;
  description: string;
  /** Toman. */
  price: number;
  /** Subtotal in Toman at or above which it is free, or `null`. */
  freeOverSubtotal: number | null;
  minDeliveryDays: number | null;
  maxDeliveryDays: number | null;
  isActive: boolean;
  /** Display order at checkout, from 0. */
  position: number;
  /** Orders placed with it; such methods are deactivated, never deleted. */
  orderCount: number;
};

type AdminShippingMethodInput = Omit<
  AdminShippingMethod,
  "id" | "position" | "orderCount"
>;

export type {
  AdminBrand,
  AdminBrandInput,
  AdminCategory,
  AdminCategoryInput,
  AdminShippingMethod,
  AdminShippingMethodInput,
};
