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

/** A product as the shop shows it, plus what the admin form edits. */
type AdminProduct = Product & {
  variantSetup: { options: AdminOption[]; variants: AdminVariant[] };
  /** Product-level Attribute values, in display order. */
  attributeValues: AttributeValueInput[];
};

export type {
  AdminAttribute,
  AdminOption,
  AdminProduct,
  AdminVariant,
  AttributeType,
  AttributeValue,
  AttributeValueInput,
};
