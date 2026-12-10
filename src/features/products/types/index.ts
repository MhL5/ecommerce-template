/** A category's slug, e.g. "electronics". */
type CategoryId = string;

type Category = {
  id: CategoryId;
  name: string;
  description: string;
  image: string;
  /** Active products in the category. */
  productCount: number;
};

type ProductSpec = {
  label: string;
  value: string;
};

/** An axis a product varies on, e.g. Color or Size. */
type ProductOption = {
  name: string;
  values: {
    value: string;
    /** CSS colour for swatch pickers. */
    swatch?: string;
  }[];
};

/** One sellable combination of option values. */
type ProductVariant = {
  id: string;
  /** Display name built from the values, e.g. "Black / M". */
  title: string;
  /** One value per option, in the same order as `Product.options`. */
  values: string[];
  sku: string;
  stock: number;
  /** Price in integer Toman. */
  price: number;
  /** Original price in Toman when this variant is on sale. */
  compareAtPrice?: number;
};

/** A product as the shop shows it, built from the catalogue tables. */
type Product = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  categoryId: CategoryId;
  description: string;
  highlights: string[];
  specs: ProductSpec[];
  /** Price in integer Toman (the default variant's). */
  price: number;
  /** Original price in Toman when the product is on sale. */
  compareAtPrice?: number;
  /** The default variant's SKU. */
  sku?: string;
  rating: number;
  reviewCount: number;
  /** Units in stock; for products with variants, the sum of their stock. */
  stock: number;
  /** Set together with `variants` when the product comes in options. */
  options?: ProductOption[];
  variants?: ProductVariant[];
  /** Image URLs in gallery order; the first is the cover. May be empty. */
  images: string[];
  /** Alt text for each of `images`, in the same order. */
  imageAlts?: string[];
  tags: string[];
  featured: boolean;
  createdAt: string;
  /**
   * Values of filterable Attributes, by Attribute slug: the chosen options,
   * the text, `"yes"` / `"no"`, or a number (in the Attribute's unit).
   */
  facetValues: Record<string, string[] | number>;
};

/** An Attribute shown as a listing filter. */
type FilterableAttribute = {
  slug: string;
  name: string;
  type: "text" | "number" | "boolean" | "select" | "multiselect";
  unit: string | null;
  /** Allowed values of `select` / `multiselect`, in order. */
  options: string[];
};

/** A filterable Attribute's section in the listing sidebar. */
type AttributeFacet =
  | {
      slug: string;
      name: string;
      kind: "values";
      /** `value` goes in the URL; `count` ignores this facet's own selection. */
      values: { value: string; label: string; count: number }[];
    }
  | {
      slug: string;
      name: string;
      kind: "range";
      unit: string | null;
      /** Bounds over the whole catalogue. */
      min: number;
      max: number;
      step: number;
    };

type Review = {
  id: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  date: string;
};

type ProductSort =
  "featured" | "newest" | "price-asc" | "price-desc" | "rating" | "name";

type ProductQuery = {
  q: string;
  categories: CategoryId[];
  brands: string[];
  minPrice: number | null;
  maxPrice: number | null;
  minRating: number | null;
  inStock: boolean;
  onSale: boolean;
  /**
   * Filterable Attribute filters by slug: the accepted values (any of them
   * matches), or one `min..max` range for number Attributes.
   */
  attributes: Record<string, string[]>;
  sort: ProductSort;
  page: number;
};

type ProductQueryResult = {
  items: Product[];
  total: number;
  page: number;
  pageCount: number;
  pageSize: number;
};

export type {
  AttributeFacet,
  Category,
  CategoryId,
  FilterableAttribute,
  Product,
  ProductQuery,
  ProductQueryResult,
  ProductOption,
  ProductSort,
  ProductSpec,
  ProductVariant,
  Review,
};
