import { describe, expect, it } from "vitest";

import {
  describeDeliveryTime,
  slugAfterNameChange,
  toShippingMethodFormValues,
  validateCategoryForm,
  validateShippingMethodForm,
} from "./catalog-settings-form";

describe("slugAfterNameChange", () => {
  it("follows the name while the slug is still the generated one", () => {
    expect(slugAfterNameChange("", "", "H")).toBe("h");
    expect(slugAfterNameChange("home", "Home", "Home & Garden")).toBe(
      "home-garden",
    );
  });

  it("keeps a slug the admin typed", () => {
    expect(slugAfterNameChange("house", "Home", "Home & Garden")).toBe("house");
  });
});

describe("validateCategoryForm", () => {
  const valid = {
    name: " Lighting ",
    slug: "lighting",
    description: "",
    image: "",
    isActive: true,
  };

  it("trims and accepts a valid category", () => {
    expect(validateCategoryForm(valid)).toEqual({
      success: true,
      data: { ...valid, name: "Lighting" },
    });
  });

  it("puts errors on their fields", () => {
    const result = validateCategoryForm({
      ...valid,
      name: "L",
      slug: "Bad Slug",
      image: "https://example.com/a.jpg",
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(Object.keys(result.errors).sort()).toEqual([
      "image",
      "name",
      "slug",
    ]);
  });
});

describe("validateShippingMethodForm", () => {
  const valid = {
    code: "standard",
    name: "Standard",
    description: "3–5 business days",
    price: "80000",
    freeOverSubtotal: "2000000",
    minDeliveryDays: "3",
    maxDeliveryDays: "5",
    isActive: true,
  };

  it("converts Toman and days to numbers", () => {
    expect(validateShippingMethodForm(valid)).toEqual({
      success: true,
      data: {
        ...valid,
        price: 80000,
        freeOverSubtotal: 2000000,
        minDeliveryDays: 3,
        maxDeliveryDays: 5,
      },
    });
  });

  it("treats empty optional fields as null and 0 as a free price", () => {
    const result = validateShippingMethodForm({
      ...valid,
      price: "0",
      freeOverSubtotal: "",
      minDeliveryDays: "",
      maxDeliveryDays: "",
    });
    expect(result.success && result.data).toMatchObject({
      price: 0,
      freeOverSubtotal: null,
      minDeliveryDays: null,
      maxDeliveryDays: null,
    });
  });

  it("rejects a delivery range that ends before it starts", () => {
    const result = validateShippingMethodForm({
      ...valid,
      minDeliveryDays: "5",
      maxDeliveryDays: "2",
    });
    expect(!result.success && result.errors.maxDeliveryDays).toBeTruthy();
  });

  it("rejects malformed amounts and a missing price", () => {
    const result = validateShippingMethodForm({
      ...valid,
      price: "",
      freeOverSubtotal: "79.5",
    });
    expect(!result.success && Object.keys(result.errors).sort()).toEqual([
      "freeOverSubtotal",
      "price",
    ]);
  });

  it("round-trips a saved method through the form", () => {
    const method = {
      id: "1",
      code: "express",
      name: "Express",
      description: "",
      price: 150000,
      freeOverSubtotal: null,
      minDeliveryDays: 1,
      maxDeliveryDays: 2,
      isActive: false,
      position: 1,
      orderCount: 4,
    };
    const result = validateShippingMethodForm(
      toShippingMethodFormValues(method),
    );
    expect(result.success && result.data).toEqual({
      code: "express",
      name: "Express",
      description: "",
      price: 150000,
      freeOverSubtotal: null,
      minDeliveryDays: 1,
      maxDeliveryDays: 2,
      isActive: false,
    });
  });
});

describe("describeDeliveryTime", () => {
  it.each([
    [null, null, ""],
    [1, 2, "1–2 business days"],
    [3, 3, "3 business days"],
    [1, null, "1 business day"],
    [null, 4, "Up to 4 business days"],
  ])("min %j, max %j → %j", (min, max, text) => {
    expect(
      describeDeliveryTime({ minDeliveryDays: min, maxDeliveryDays: max }),
    ).toBe(text);
  });
});
