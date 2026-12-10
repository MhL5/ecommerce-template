/*
 * Order maths shared by the server (checkout, which is authoritative) and the
 * client (cart and checkout previews). Pure: shipping methods and discounts
 * come from the database and are passed in. Money is integer Toman and prices
 * include VAT, so there is no tax line.
 */

/** A shipping method as the shop offers it (mirrors `shipping_method`). */
type ShippingMethod = {
  /** Stable key, e.g. "standard" or "express". */
  code: string;
  name: string;
  description: string;
  /** Toman. */
  price: number;
  /** Subtotal in Toman at or above which this method is free. */
  freeOverSubtotal: number | null;
};

/** A resolved discount code (mirrors the parts of `discount` checkout needs). */
type Discount = {
  code: string;
  kind: "percent" | "fixed" | "free-shipping";
  /** Percent (10 = 10%) or Toman, depending on `kind`. */
  value: number;
  /** Subtotal in Toman the order must reach for the code to apply. */
  minSubtotal?: number;
  description: string;
};

type ShippingPrice = Pick<ShippingMethod, "price" | "freeOverSubtotal">;

function getShippingCost(subtotal: number, method: ShippingPrice | null) {
  if (subtotal === 0 || !method) return 0;
  if (method.freeOverSubtotal !== null && subtotal >= method.freeOverSubtotal)
    return 0;
  return method.price;
}

/** The lowest free-shipping threshold on offer, or `null` when none is. */
function getFreeShippingThreshold(methods: ShippingPrice[]) {
  const thresholds = methods
    .map((method) => method.freeOverSubtotal)
    .filter((value): value is number => value !== null);
  return thresholds.length ? Math.min(...thresholds) : null;
}

/** Toman taken off the subtotal (0 for free-shipping codes). */
function getDiscountAmount(subtotal: number, discount: Discount | null) {
  if (!discount || subtotal < (discount.minSubtotal ?? 0)) return 0;
  if (discount.kind === "percent") {
    return Math.round((subtotal * discount.value) / 100);
  }
  if (discount.kind === "fixed") return Math.min(subtotal, discount.value);
  return 0;
}

type OrderTotals = {
  subtotal: number;
  /** Toman taken off by a discount code. */
  discount: number;
  shipping: number;
  total: number;
};

/** Prices include VAT, so the total is the discounted subtotal plus shipping. */
function computeTotals(
  subtotal: number,
  method: ShippingPrice | null,
  discountCode: Discount | null = null,
): OrderTotals {
  const discount = getDiscountAmount(subtotal, discountCode);
  const freeShipping =
    discountCode?.kind === "free-shipping" &&
    subtotal >= (discountCode.minSubtotal ?? 0);
  const shipping = freeShipping ? 0 : getShippingCost(subtotal, method);

  return {
    subtotal,
    discount,
    shipping,
    total: subtotal - discount + shipping,
  };
}

export {
  computeTotals,
  getDiscountAmount,
  getFreeShippingThreshold,
  getShippingCost,
  type Discount,
  type OrderTotals,
  type ShippingMethod,
};
