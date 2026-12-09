import type { Discount } from "@/features/cart/utils/totals";
import type { DiscountCode, DiscountStatus } from "@/features/checkout/types";
import { formatPrice } from "@/lib/format";

type DiscountLookup =
  { ok: true; discount: Discount } | { ok: false; error: string };

const DAY = 24 * 60 * 60 * 1000;

/** Dates are whole days: from the start of `startsAt` to the end of `endsAt`. */
function getDiscountStatus(
  code: DiscountCode,
  uses: number,
  now: number,
): DiscountStatus {
  if (!code.isActive) return "disabled";
  if (code.startsAt && now < Date.parse(code.startsAt)) return "scheduled";
  if (code.endsAt && now >= Date.parse(code.endsAt) + DAY) return "expired";
  if (code.usageLimit !== null && uses >= code.usageLimit) return "used-up";
  return "active";
}

const statusErrors: Record<Exclude<DiscountStatus, "active">, string> = {
  disabled: "That code isn’t valid",
  scheduled: "That code isn’t active yet",
  expired: "That code has expired",
  "used-up": "That code has been fully redeemed",
};

/** Validates a code (already looked up, or `undefined`) against the subtotal in Toman. */
function lookupDiscount(
  rawCode: string,
  subtotal: number,
  discount: DiscountCode | undefined,
  now = Date.now(),
): DiscountLookup {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { ok: false, error: "Enter a code" };
  if (!discount) return { ok: false, error: "That code isn’t valid" };

  const status = getDiscountStatus(discount, discount.usedCount, now);
  if (status !== "active") return { ok: false, error: statusErrors[status] };

  if (discount.minSubtotal && subtotal < discount.minSubtotal) {
    return {
      ok: false,
      error: `${code} needs a subtotal of ${formatPrice(discount.minSubtotal)}`,
    };
  }
  return { ok: true, discount: toDiscount(discount) };
}

/** Just the parts the totals need. */
function toDiscount(code: DiscountCode): Discount {
  const discount: Discount = {
    code: code.code,
    kind: code.kind,
    value: code.value,
    description: code.description,
  };
  if (code.minSubtotal !== undefined) discount.minSubtotal = code.minSubtotal;
  return discount;
}

/** e.g. "10% off", "۵۰۰٬۰۰۰ تومان off", "Free shipping". */
function describeDiscountValue(code: Discount) {
  if (code.kind === "percent") return `${code.value}% off`;
  if (code.kind === "fixed") return `${formatPrice(code.value)} off`;
  return "Free shipping";
}

export {
  describeDiscountValue,
  getDiscountStatus,
  lookupDiscount,
  type DiscountLookup,
};
