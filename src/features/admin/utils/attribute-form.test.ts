import type { AdminAttribute } from "@/features/admin/types";
import { describe, expect, it } from "vitest";

import {
  type AttributeFormValues,
  emptyAttributeDraft,
  toAttributeDrafts,
  validateAttributeDrafts,
  validateAttributeForm,
} from "./attribute-form";

const form = (values: Partial<AttributeFormValues>): AttributeFormValues => ({
  name: "Material",
  type: "select",
  unit: "",
  isFilterable: true,
  options: [],
  ...values,
});

describe("validateAttributeForm", () => {
  it("builds the input for a select attribute, skipping blank values", () => {
    expect(
      validateAttributeForm(
        form({
          name: "  Material ",
          options: [
            { key: "1", id: "wool-id", value: " Wool " },
            { key: "2", value: "" },
            { key: "3", value: "Silk" },
          ],
        }),
      ),
    ).toEqual({
      success: true,
      data: {
        name: "Material",
        type: "select",
        unit: null,
        isFilterable: true,
        options: [{ id: "wool-id", value: "Wool" }, { value: "Silk" }],
      },
    });
  });

  it("needs a name and at least one value for select types", () => {
    const result = validateAttributeForm(form({ name: " ", options: [] }));
    expect(result).toEqual({
      success: false,
      errors: { name: "Name is required", options: "Add at least one value" },
    });
  });

  it("flags values listed twice, ignoring case", () => {
    const result = validateAttributeForm(
      form({
        options: [
          { key: "a", value: "Wool" },
          { key: "b", value: "wool" },
        ],
      }),
    );
    expect(result).toEqual({
      success: false,
      errors: { option: { b: "wool is listed twice" } },
    });
  });

  it("keeps a unit only for numbers and drops options for other types", () => {
    const number = validateAttributeForm(
      form({
        type: "number",
        unit: " g ",
        options: [{ key: "a", value: "x" }],
      }),
    );
    expect(number).toMatchObject({
      success: true,
      data: { unit: "g", options: [] },
    });
    const text = validateAttributeForm(form({ type: "text", unit: "g" }));
    expect(text).toMatchObject({ success: true, data: { unit: null } });
  });
});

const attribute = (
  id: string,
  type: AdminAttribute["type"],
  options: string[] = [],
): AdminAttribute => ({
  id,
  slug: id,
  name: id,
  type,
  unit: null,
  isFilterable: false,
  productCount: 0,
  options: options.map((value) => ({ id: value, value, productCount: 0 })),
});

describe("validateAttributeDrafts", () => {
  const attributes = [
    attribute("care", "text"),
    attribute("weight", "number"),
    attribute("waterproof", "boolean"),
    attribute("material", "select", ["wool", "silk"]),
    attribute("features", "multiselect", ["gps", "nfc"]),
  ];

  it("turns each draft into a typed value", () => {
    const drafts = [
      { ...emptyAttributeDraft("care"), text: " Hand wash " },
      { ...emptyAttributeDraft("weight"), number: "-1.5" },
      { ...emptyAttributeDraft("waterproof"), boolean: false },
      { ...emptyAttributeDraft("material"), optionIds: ["silk"] },
      { ...emptyAttributeDraft("features"), optionIds: ["gps", "nfc"] },
    ];
    expect(validateAttributeDrafts(drafts, attributes)).toEqual({
      success: true,
      data: [
        { attributeId: "care", value: "Hand wash" },
        { attributeId: "weight", value: -1.5 },
        { attributeId: "waterproof", value: false },
        { attributeId: "material", value: ["silk"] },
        { attributeId: "features", value: ["gps", "nfc"] },
      ],
    });
  });

  it("reports empty values and non-numbers by attribute", () => {
    const drafts = [
      emptyAttributeDraft("care"),
      { ...emptyAttributeDraft("weight"), number: "12 g" },
      emptyAttributeDraft("material"),
    ];
    const result = validateAttributeDrafts(drafts, attributes);
    expect(result.success).toBe(false);
    expect(!result.success && Object.keys(result.errors)).toEqual([
      "care",
      "weight",
      "material",
    ]);
  });

  it("drops drafts for deleted attributes and options", () => {
    const drafts = [
      { ...emptyAttributeDraft("gone"), text: "x" },
      { ...emptyAttributeDraft("features"), optionIds: ["gps", "removed"] },
    ];
    expect(validateAttributeDrafts(drafts, attributes)).toEqual({
      success: true,
      data: [{ attributeId: "features", value: ["gps"] }],
    });
  });

  it("round-trips saved values into drafts", () => {
    expect(
      toAttributeDrafts([
        { attributeId: "weight", value: 254 },
        { attributeId: "features", value: ["nfc"] },
      ]),
    ).toEqual([
      { ...emptyAttributeDraft("weight"), number: "254" },
      { ...emptyAttributeDraft("features"), optionIds: ["nfc"] },
    ]);
  });
});
