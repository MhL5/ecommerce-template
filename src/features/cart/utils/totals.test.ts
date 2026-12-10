import { describe, expect, it } from "vitest";

import { type Discount, computeTotals, getDiscountAmount } from "./totals";

const standard = { price: 90_000, freeOverSubtotal: 2_000_000 };
const express = { price: 180_000, freeOverSubtotal: null };

const percent: Discount = {
  code: "WELCOME10",
  kind: "percent",
  value: 10,
  description: "10% off",
};
const fixed: Discount = {
  code: "SAVE500",
  kind: "fixed",
  value: 500_000,
  minSubtotal: 3_000_000,
  description: "500,000 Toman off",
};
const freeShipping: Discount = {
  code: "FREESHIP",
  kind: "free-shipping",
  value: 0,
  description: "Free shipping",
};

describe("computeTotals", () => {
  it("adds shipping to the subtotal with no tax line", () => {
    const totals = computeTotals(800_000, standard);
    expect(totals).toEqual({
      subtotal: 800_000,
      discount: 0,
      shipping: 90_000,
      total: 890_000,
    });
    expect(totals).not.toHaveProperty("tax");
  });

  it("makes shipping free at the method's threshold", () => {
    expect(computeTotals(2_000_000, standard)).toMatchObject({
      shipping: 0,
      total: 2_000_000,
    });
  });

  it("takes a percent discount off the subtotal", () => {
    expect(computeTotals(1_250_000, express, percent)).toEqual({
      subtotal: 1_250_000,
      discount: 125_000,
      shipping: 180_000,
      total: 1_305_000,
    });
  });

  it("applies a fixed discount only from its minimum subtotal", () => {
    expect(computeTotals(2_500_000, express, fixed).discount).toBe(0);
    expect(computeTotals(3_000_000, express, fixed)).toEqual({
      subtotal: 3_000_000,
      discount: 500_000,
      shipping: 180_000,
      total: 2_680_000,
    });
  });

  it("drops shipping for a free-shipping code", () => {
    expect(computeTotals(800_000, express, freeShipping)).toEqual({
      subtotal: 800_000,
      discount: 0,
      shipping: 0,
      total: 800_000,
    });
  });

  it("charges nothing for an empty cart", () => {
    expect(computeTotals(0, standard).total).toBe(0);
  });
});

describe("getDiscountAmount", () => {
  it("never takes off more than the subtotal", () => {
    expect(getDiscountAmount(300_000, { ...fixed, minSubtotal: 0 })).toBe(
      300_000,
    );
  });

  it("caps a percent above 100 at the subtotal", () => {
    expect(getDiscountAmount(300_000, { ...percent, value: 150 })).toBe(
      300_000,
    );
    expect(computeTotals(300_000, null, { ...percent, value: 150 }).total).toBe(
      0,
    );
  });

  it("rounds percent discounts to whole Toman", () => {
    expect(getDiscountAmount(333_335, percent)).toBe(33_334);
  });
});
