import type { ShippingMethod } from "../types";

/** Delivery options offered at checkout. Standard is free over 2,000,000 Toman. */
const shippingMethods: ShippingMethod[] = [
  {
    code: "standard",
    name: "Standard",
    description: "3–5 business days",
    price: 90_000,
    freeOverSubtotal: 2_000_000,
    minDeliveryDays: 3,
    maxDeliveryDays: 5,
  },
  {
    code: "express",
    name: "Express",
    description: "1–2 business days",
    price: 180_000,
    freeOverSubtotal: null,
    minDeliveryDays: 1,
    maxDeliveryDays: 2,
  },
];

export { shippingMethods };
