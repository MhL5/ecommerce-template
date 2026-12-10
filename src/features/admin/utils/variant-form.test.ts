import type { AdminProduct } from "@/features/admin/types";
import { describe, expect, it } from "vitest";

import {
  type OptionDraft,
  resolveOptions,
  toVariantSetupDraft,
  validateVariantSetup,
  variantRows,
} from "./variant-form";

const setup: AdminProduct["variantSetup"] = {
  options: [
    {
      id: "color",
      name: "Color",
      isActive: true,
      values: [
        { id: "red", value: "Red", isActive: true },
        { id: "blue", value: "Blue", isActive: false },
      ],
    },
  ],
  variants: [
    {
      id: "default",
      title: "",
      valueIds: [],
      sku: "TEE",
      price: 1500,
      compareAtPrice: null,
      stock: 3,
      isActive: false,
    },
    {
      id: "v-red",
      title: "Red",
      valueIds: ["red"],
      sku: "TEE-RED",
      price: 2000,
      compareAtPrice: 2500,
      stock: 4,
      isActive: true,
    },
    {
      id: "v-blue",
      title: "Blue",
      valueIds: ["blue"],
      sku: "TEE-BLUE",
      price: 2100,
      compareAtPrice: null,
      stock: 0,
      isActive: false,
    },
  ],
};
const product = { variantSetup: setup } as AdminProduct;

function rowsFor(options: OptionDraft[]) {
  const draft = toVariantSetupDraft(product);
  return variantRows(resolveOptions(options, setup.options), draft.variants);
}

describe("toVariantSetupDraft", () => {
  it("starts from the active options and values", () => {
    expect(toVariantSetupDraft(product).options).toEqual([
      {
        key: "color",
        id: "color",
        name: "Color",
        values: [{ key: "red", id: "red", value: "Red" }],
      },
    ]);
  });

  it("starts a new product with no options and no rows", () => {
    expect(toVariantSetupDraft()).toEqual({ options: [], variants: {} });
  });
});

describe("variantRows", () => {
  it("shows a saved Variant's values", () => {
    const rows = rowsFor(toVariantSetupDraft(product).options);
    expect(rows).toEqual([
      {
        key: "red",
        title: "Red",
        values: ["Red"],
        draft: {
          sku: "TEE-RED",
          price: "2000",
          compareAtPrice: "2500",
          stock: "4",
          isActive: true,
        },
      },
    ]);
  });

  it("brings back a removed value's Variant, active again", () => {
    const rows = rowsFor([
      {
        key: "color",
        id: "color",
        name: "Color",
        values: [
          { key: "red", id: "red", value: "Red" },
          { key: "new-1", value: " Blue " },
        ],
      },
    ]);
    expect(rows[1]).toMatchObject({
      key: "blue",
      title: "Blue",
      draft: { sku: "TEE-BLUE", price: "2100", isActive: true },
    });
  });

  it("keeps a renamed value's data", () => {
    const rows = rowsFor([
      {
        key: "color",
        id: "color",
        name: "Colour",
        values: [{ key: "red", id: "red", value: "Crimson" }],
      },
    ]);
    expect(rows[0]).toMatchObject({
      title: "Crimson",
      draft: { sku: "TEE-RED" },
    });
  });

  it("starts new combinations with the first price", () => {
    const rows = rowsFor([
      {
        key: "color",
        id: "color",
        name: "Color",
        values: [
          { key: "red", id: "red", value: "Red" },
          { key: "new-2", value: "Green" },
        ],
      },
    ]);
    expect(rows[1]!.draft).toEqual({
      sku: "",
      price: "2000",
      compareAtPrice: "",
      stock: "0",
      isActive: true,
    });
  });

  it("returns to the Default Variant when every option is removed", () => {
    expect(rowsFor([])).toEqual([
      {
        key: "",
        title: "",
        values: [],
        draft: {
          sku: "TEE",
          price: "1500",
          compareAtPrice: "",
          stock: "3",
          isActive: true,
        },
      },
    ]);
  });
});

describe("validateVariantSetup", () => {
  const draft = toVariantSetupDraft(product);

  it("returns options and one Variant per combination", () => {
    const result = validateVariantSetup(
      resolveOptions(draft.options, setup.options),
      draft.variants,
    );
    expect(result).toEqual({
      success: true,
      data: {
        options: [
          { id: "color", name: "Color", values: [{ id: "red", value: "Red" }] },
        ],
        variants: [
          {
            values: ["Red"],
            sku: "TEE-RED",
            price: 2000,
            compareAtPrice: 2500,
            stock: 4,
            isActive: true,
          },
        ],
      },
    });
  });

  it("flags blank and repeated names", () => {
    const result = validateVariantSetup(
      resolveOptions(
        [
          {
            key: "a",
            name: "",
            values: [
              { key: "x", value: "S" },
              { key: "y", value: "s" },
            ],
          },
          { key: "b", name: "Size", values: [] },
        ],
        [],
      ),
      {},
    );
    expect(result).toEqual({
      success: false,
      errors: {
        options: {
          a: { name: "Name the option", value: { y: "Already listed" } },
          b: { values: "Add at least one value" },
        },
        variants: {},
      },
    });
  });

  it("flags a compare-at price that isn't above the price", () => {
    const result = validateVariantSetup(
      resolveOptions(draft.options, setup.options),
      { red: { ...draft.variants["red"]!, compareAtPrice: "10" } },
    );
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.errors.variants["red"]).toEqual({
        compareAtPrice: "Must be higher than the price (it's the 'was' price)",
      });
  });

  it("needs at least one active Variant", () => {
    const result = validateVariantSetup(
      resolveOptions(draft.options, setup.options),
      { red: { ...draft.variants["red"]!, isActive: false } },
    );
    expect(result).toMatchObject({
      success: false,
      errors: { general: "Keep at least one variant active" },
    });
  });
});
