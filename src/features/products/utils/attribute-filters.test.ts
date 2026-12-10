import type { FilterableAttribute, Product } from "@/features/products/types";
import { describe, expect, it } from "vitest";

import {
  appendAttributeParams,
  formatAttributeRange,
  knownAttributeFilters,
  matchesAttributeFilters,
  parseAttributeParams,
  parseRange,
  rangeStep,
} from "./attribute-filters";

const product = (facetValues: Product["facetValues"]) =>
  ({ facetValues }) as Product;

const attributes: FilterableAttribute[] = [
  {
    slug: "material",
    name: "Material",
    type: "select",
    unit: null,
    options: ["Wool", "Silk"],
  },
  { slug: "weight", name: "Weight", type: "number", unit: "g", options: [] },
  {
    slug: "waterproof",
    name: "Waterproof",
    type: "boolean",
    unit: null,
    options: [],
  },
  { slug: "fit", name: "Fit", type: "text", unit: null, options: [] },
];

describe("parseAttributeParams", () => {
  it("reads attr_ params, repeated or single, without splitting commas", () => {
    expect(
      parseAttributeParams({
        attr_material: ["Wool", " Silk ", "Wool"],
        attr_fit: "Slim, tapered",
        attr_empty: "",
        attr_: "x",
        brand: "Acme",
      }),
    ).toEqual({ material: ["Wool", "Silk"], fit: ["Slim, tapered"] });
  });

  it("round-trips through appendAttributeParams in slug order", () => {
    const params = new URLSearchParams();
    appendAttributeParams(params, {
      weight: ["100..300"],
      material: ["Wool", "Silk"],
    });
    expect(params.toString()).toBe(
      "attr_material=Wool&attr_material=Silk&attr_weight=100..300",
    );
    expect(
      parseAttributeParams(
        Object.fromEntries(
          [...new Set(params.keys())].map((key) => [key, params.getAll(key)]),
        ),
      ),
    ).toEqual({ material: ["Wool", "Silk"], weight: ["100..300"] });
  });
});

describe("parseRange", () => {
  it("reads open and closed ranges", () => {
    expect(parseRange("100..300")).toEqual({ min: 100, max: 300 });
    expect(parseRange("1.5..")).toEqual({ min: 1.5, max: null });
    expect(parseRange("..-2")).toEqual({ min: null, max: -2 });
    expect(parseRange("300..100")).toEqual({ min: 100, max: 300 });
  });

  it("rejects anything else", () => {
    for (const value of [undefined, "", "..", "100", "a..b", "1..2..3"])
      expect(parseRange(value)).toBeNull();
  });
});

describe("knownAttributeFilters", () => {
  it("keeps only filterable attributes with values that can match", () => {
    expect(
      knownAttributeFilters(
        {
          material: ["Wool", "Cotton"],
          weight: ["300..100"],
          waterproof: ["yes", "maybe"],
          fit: ["Slim"],
          hidden: ["x"],
        },
        attributes,
      ),
    ).toEqual({
      material: ["Wool"],
      weight: ["100..300"],
      waterproof: ["yes"],
      fit: ["Slim"],
    });
    expect(
      knownAttributeFilters(
        { weight: ["heavy"], material: ["Cotton"] },
        attributes,
      ),
    ).toEqual({});
  });
});

describe("matchesAttributeFilters", () => {
  const wool = product({ material: ["Wool"], weight: 250, waterproof: ["no"] });
  const silk = product({ material: ["Silk"], weight: 120 });

  it("matches any chosen value within an attribute, all attributes together", () => {
    expect(matchesAttributeFilters(wool, { material: ["Wool", "Silk"] })).toBe(
      true,
    );
    expect(
      matchesAttributeFilters(wool, {
        material: ["Wool"],
        waterproof: ["yes"],
      }),
    ).toBe(false);
  });

  it("checks number ranges inclusively", () => {
    expect(matchesAttributeFilters(wool, { weight: ["250..300"] })).toBe(true);
    expect(matchesAttributeFilters(silk, { weight: ["..119"] })).toBe(false);
    expect(matchesAttributeFilters(silk, { weight: ["100.."] })).toBe(true);
  });

  it("leaves out products without a value", () => {
    expect(matchesAttributeFilters(silk, { waterproof: ["no"] })).toBe(false);
    expect(matchesAttributeFilters(silk, {})).toBe(true);
  });
});

describe("rangeStep", () => {
  it("gives about 100 tidy stops", () => {
    expect(rangeStep(0, 1000)).toBe(10);
    expect(rangeStep(99, 540)).toBe(5);
    expect(rangeStep(0, 30)).toBe(1);
    expect(rangeStep(0, 1.5)).toBeCloseTo(0.02);
  });
});

describe("formatAttributeRange", () => {
  it("reads naturally with the unit", () => {
    expect(formatAttributeRange({ min: 100, max: 300 }, "g")).toBe("100–300 g");
    expect(formatAttributeRange({ min: 100, max: null }, null)).toBe(
      "100 or more",
    );
    expect(formatAttributeRange({ min: null, max: 3 }, "kg")).toBe(
      "Up to 3 kg",
    );
  });
});
