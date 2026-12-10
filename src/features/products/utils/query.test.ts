import type { FilterableAttribute, Product } from "@/features/products/types";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_QUERY,
  countActiveFilters,
  filterProducts,
  getAttributeFacets,
  parseProductQuery,
  productsHref,
} from "./query";

const product = (
  id: string,
  facetValues: Product["facetValues"],
  brand = "Acme",
): Product => ({
  id,
  slug: id,
  name: id,
  brand,
  categoryId: "clothing",
  description: "",
  highlights: [],
  specs: [],
  price: 1000,
  rating: 4,
  reviewCount: 0,
  stock: 1,
  images: [],
  tags: [],
  featured: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  facetValues,
});

const attributes: FilterableAttribute[] = [
  {
    slug: "material",
    name: "Material",
    type: "select",
    unit: null,
    options: ["Wool", "Silk", "Linen"],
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
  { slug: "unused", name: "Unused", type: "text", unit: null, options: [] },
];

const products = [
  product("a", {
    material: ["Wool"],
    weight: 300,
    waterproof: ["yes"],
    fit: ["Slim"],
  }),
  product("b", {
    material: ["Silk"],
    weight: 120,
    waterproof: ["no"],
    fit: ["Relaxed"],
  }),
  product("c", { material: ["Wool"], weight: 200 }, "Other"),
];

describe("listing URL with Attribute filters", () => {
  it("parses attr_ params next to the built-in filters", () => {
    const query = parseProductQuery({
      brand: "Acme",
      attr_material: ["Wool", "Silk"],
      attr_weight: "100..250",
    });
    expect(query.brands).toEqual(["Acme"]);
    expect(query.attributes).toEqual({
      material: ["Wool", "Silk"],
      weight: ["100..250"],
    });
    expect(countActiveFilters(query)).toBe(4);
  });

  it("serializes them back", () => {
    expect(
      productsHref({ ...DEFAULT_QUERY, attributes: { material: ["Wool"] } }),
    ).toBe("/products?attr_material=Wool");
    expect(productsHref(DEFAULT_QUERY)).toBe("/products");
  });
});

describe("filterProducts with Attribute filters", () => {
  it("combines them with the other filters", () => {
    const query = {
      ...DEFAULT_QUERY,
      brands: ["Acme"],
      attributes: { material: ["Wool"] },
    };
    expect(filterProducts(products, query).map((p) => p.id)).toEqual(["a"]);
  });
});

describe("getAttributeFacets", () => {
  it("builds one section per attribute some product has", () => {
    const facets = getAttributeFacets(products, DEFAULT_QUERY, attributes);
    expect(facets.map((facet) => facet.slug)).toEqual([
      "material",
      "weight",
      "waterproof",
      "fit",
    ]);
    expect(facets[0]).toEqual({
      slug: "material",
      name: "Material",
      kind: "values",
      // Options in their order; Linen is on no product.
      values: [
        { value: "Wool", label: "Wool", count: 2 },
        { value: "Silk", label: "Silk", count: 1 },
      ],
    });
    expect(facets[1]).toEqual({
      slug: "weight",
      name: "Weight",
      kind: "range",
      unit: "g",
      min: 120,
      max: 300,
      step: 2,
    });
    expect(facets[2]).toMatchObject({
      values: [
        { value: "yes", label: "Yes", count: 1 },
        { value: "no", label: "No", count: 1 },
      ],
    });
    expect(facets[3]).toMatchObject({
      values: [
        { value: "Relaxed", count: 1 },
        { value: "Slim", count: 1 },
      ],
    });
  });

  it("counts each facet ignoring its own selection but not the others", () => {
    const query = {
      ...DEFAULT_QUERY,
      attributes: { material: ["Silk"], weight: ["150.."] },
    };
    const [material, , waterproof] = getAttributeFacets(
      products,
      query,
      attributes,
    );
    // Weight ≥ 150 leaves a (Wool) and c (Wool), whatever Material is picked.
    expect(material).toMatchObject({
      values: [
        { value: "Wool", count: 2 },
        { value: "Silk", count: 0 },
      ],
    });
    // Silk and ≥ 150 g together match nothing.
    expect(waterproof).toMatchObject({
      values: [
        { value: "yes", count: 0 },
        { value: "no", count: 0 },
      ],
    });
  });

  it("skips number attributes with a single value", () => {
    const facets = getAttributeFacets(
      [product("x", { weight: 5 }), product("y", { weight: 5 })],
      DEFAULT_QUERY,
      attributes,
    );
    expect(facets).toEqual([]);
  });
});
