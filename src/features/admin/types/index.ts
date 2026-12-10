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
  /** Whole Toman. */
  price: number;
  compareAtPrice: number | null;
  stock: number;
  isActive: boolean;
};

type AttributeType = "text" | "number" | "boolean" | "select" | "multiselect";

/** A shop-wide Attribute with its allowed values and how much it is used. */
type AdminAttribute = {
  id: string;
  /** Used in listing filter URLs; kept when the Attribute is renamed. */
  slug: string;
  name: string;
  type: AttributeType;
  /** Shown after number values, e.g. "g". */
  unit: string | null;
  isFilterable: boolean;
  /** Products (not deleted) that have a value for it. */
  productCount: number;
  /** Allowed values of `select` / `multiselect` Attributes, in order. */
  options: { id: string; value: string; productCount: number }[];
};

/**
 * A Product's value for one Attribute: text, a number (in the Attribute's
 * unit), yes / no, or the chosen option ids (one for `select`).
 */
type AttributeValue = string | number | boolean | string[];

type AttributeValueInput = { attributeId: string; value: AttributeValue };

/** One image of a Product's gallery. */
type AdminImage = { id: string; url: string; alt: string };

/** A product as the shop shows it, plus what the admin form edits. */
type AdminProduct = Product & {
  variantSetup: { options: AdminOption[]; variants: AdminVariant[] };
  /** Product-level Attribute values, in display order. */
  attributeValues: AttributeValueInput[];
  /** The Product's images in shop order; the first is the cover. */
  gallery: AdminImage[];
};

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
  AdminAttribute,
  AdminBrand,
  AdminBrandInput,
  AdminCategory,
  AdminCategoryInput,
  AdminImage,
  AdminOption,
  AdminProduct,
  AdminShippingMethod,
  AdminShippingMethodInput,
  AdminVariant,
  AttributeType,
  AttributeValue,
  AttributeValueInput,
};
