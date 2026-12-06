/*
 * Shapes of the seed data in `./data`. They describe the demo shop as it was
 * written by hand, before it becomes rows; the app never imports them.
 */

type Category = {
  id: string;
  name: string;
  description: string;
  image: string;
};

type ProductSpec = {
  label: string;
  value: string;
};

type ProductOption = {
  name: string;
  values: {
    value: string;
    /** CSS colour for swatch pickers. */
    swatch?: string;
  }[];
};

type ProductVariant = {
  id: string;
  /** e.g. "Black / M". */
  title: string;
  /** One value per option, in the same order as `Product.options`. */
  values: string[];
  sku: string;
  stock: number;
};

type Product = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  categoryId: string;
  description: string;
  highlights: string[];
  specs: ProductSpec[];
  /** Cents. */
  price: number;
  compareAtPrice?: number;
  rating: number;
  reviewCount: number;
  /** For products with variants, the sum of their stock. */
  stock: number;
  options?: ProductOption[];
  variants?: ProductVariant[];
  images: string[];
  tags: string[];
  featured: boolean;
  createdAt: string;
};

type Review = {
  id: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  date: string;
};

type ReviewStatus = "pending" | "published" | "rejected";

type CustomerReview = Review & {
  productId: string;
  userId: string;
  status: ReviewStatus;
  isVerifiedPurchase: boolean;
};

type UserRole = "customer" | "admin";

type User = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  /** Plain-text demo password, hashed by Better Auth when seeding; `null` can't sign in. */
  password: string | null;
  createdAt: string;
};

type Discount = {
  code: string;
  kind: "percent" | "fixed" | "free-shipping";
  /** Percent (10 = 10%) or cents, depending on `kind`. */
  value: number;
  minSubtotal?: number;
  description: string;
};

type DiscountCode = Discount & {
  id: string;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  isActive: boolean;
  createdAt: string;
};

type ShippingMethod = {
  code: "standard" | "express";
  name: string;
  description: string;
  /** Cents. */
  price: number;
  /** Subtotal in cents at or above which this method is free. */
  freeOverSubtotal: number | null;
  minDeliveryDays: number;
  maxDeliveryDays: number;
};

type OrderStatus = "processing" | "shipped" | "delivered" | "cancelled";

type OrderItem = {
  productId: string;
  variantId?: string;
  slug: string;
  name: string;
  brand: string;
  image: string;
  /** Unit price in cents. */
  price: number;
  quantity: number;
};

type OrderAddress = {
  firstName: string;
  lastName: string;
  address1: string;
  address2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  phone: string;
};

type Order = {
  id: string;
  number: string;
  createdAt: string;
  status: OrderStatus;
  userId: string | null;
  email: string;
  items: OrderItem[];
  shippingAddress: OrderAddress;
  shippingMethod: ShippingMethod["code"];
  totals: {
    subtotal: number;
    discount: number;
    shipping: number;
    tax: number;
    total: number;
  };
  discountCode?: string;
  payment: { brand: string; last4: string };
};

export type {
  Category,
  CustomerReview,
  Discount,
  DiscountCode,
  Order,
  OrderAddress,
  OrderItem,
  OrderStatus,
  Product,
  ProductOption,
  ProductSpec,
  ProductVariant,
  Review,
  ShippingMethod,
  User,
};
