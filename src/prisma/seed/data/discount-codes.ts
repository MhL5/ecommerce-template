import type { DiscountCode } from "../types";

/** Promo codes accepted at checkout (case-insensitive). */
const discountCodes: DiscountCode[] = [
  {
    id: "discount-welcome10",
    code: "WELCOME10",
    kind: "percent",
    value: 10,
    description: "10% off your order",
    startsAt: null,
    endsAt: null,
    usageLimit: null,
    isActive: true,
    createdAt: "2026-07-01T09:00:00.000Z",
  },
  {
    id: "discount-freeship",
    code: "FREESHIP",
    kind: "free-shipping",
    value: 0,
    description: "Free shipping on any delivery speed",
    startsAt: null,
    endsAt: null,
    usageLimit: null,
    isActive: true,
    createdAt: "2026-07-01T09:00:00.000Z",
  },
  {
    id: "discount-save500",
    code: "SAVE500",
    kind: "fixed",
    value: 500_000,
    minSubtotal: 3_000_000,
    description: "500,000 Toman off orders of 3,000,000 Toman or more",
    startsAt: null,
    endsAt: null,
    usageLimit: 500,
    isActive: true,
    createdAt: "2026-07-15T09:00:00.000Z",
  },
];

export { discountCodes };
