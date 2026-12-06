import type { ShippingMethod } from "../types";

/** Delivery options offered at checkout. Standard is free over $75. */
const shippingMethods: ShippingMethod[] = [
  {
    code: "standard",
    name: "Standard",
    description: "3–5 business days",
    price: 695,
    freeOverSubtotal: 7500,
    minDeliveryDays: 3,
    maxDeliveryDays: 5,
  },
  {
    code: "express",
    name: "Express",
    description: "1–2 business days",
    price: 1495,
    freeOverSubtotal: null,
    minDeliveryDays: 1,
    maxDeliveryDays: 2,
  },
];

export { shippingMethods };
