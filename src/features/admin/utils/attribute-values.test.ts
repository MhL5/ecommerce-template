import { describe, expect, it } from "vitest";

import {
  type AttributeDefinition,
  type StoredAttributeValue,
  toAttributeValueInputs,
  toAttributeValueRows,
  toProductAttributeRows,
} from "./attribute-values";

const definition = (
  type: AttributeDefinition["type"],
  options: string[] = [],
): AttributeDefinition => ({
  id: `${type}-id`,
  name: type,
  type,
  options: options.map((id) => ({ id })),
});

const blank = {
  valueText: null,
  valueNumber: null,
  valueBoolean: null,
  optionId: null,
};

describe("toAttributeValueRows", () => {
  it("stores trimmed text", () => {
    expect(toAttributeValueRows(definition("text"), "  Wool ", 2)).toEqual({
      rows: [
        { ...blank, attributeId: "text-id", valueText: "Wool", position: 2 },
      ],
    });
  });

  it("refuses empty or overlong text and non-text", () => {
    expect(toAttributeValueRows(definition("text"), "  ", 0)).toHaveProperty(
      "error",
    );
    expect(
      toAttributeValueRows(definition("text"), "x".repeat(201), 0),
    ).toHaveProperty("error");
    expect(toAttributeValueRows(definition("text"), 5, 0)).toHaveProperty(
      "error",
    );
  });

  it("stores finite numbers only", () => {
    expect(toAttributeValueRows(definition("number"), 254.5, 0)).toEqual({
      rows: [
        { ...blank, attributeId: "number-id", valueNumber: 254.5, position: 0 },
      ],
    });
    expect(toAttributeValueRows(definition("number"), "254", 0)).toHaveProperty(
      "error",
    );
    expect(
      toAttributeValueRows(definition("number"), Number.NaN, 0),
    ).toHaveProperty("error");
  });

  it("stores yes / no", () => {
    expect(toAttributeValueRows(definition("boolean"), false, 0)).toEqual({
      rows: [
        {
          ...blank,
          attributeId: "boolean-id",
          valueBoolean: false,
          position: 0,
        },
      ],
    });
    expect(
      toAttributeValueRows(definition("boolean"), "yes", 0),
    ).toHaveProperty("error");
  });

  it("stores one option for select", () => {
    const select = definition("select", ["wool", "silk"]);
    expect(toAttributeValueRows(select, ["silk"], 1)).toEqual({
      rows: [
        { ...blank, attributeId: "select-id", optionId: "silk", position: 1 },
      ],
    });
    expect(toAttributeValueRows(select, ["wool", "silk"], 0)).toEqual({
      error: "select takes one value",
    });
    expect(toAttributeValueRows(select, [], 0)).toHaveProperty("error");
    expect(toAttributeValueRows(select, ["cotton"], 0)).toHaveProperty("error");
  });

  it("stores one row per chosen multiselect option, once each", () => {
    const multi = definition("multiselect", ["gps", "nfc"]);
    const result = toAttributeValueRows(multi, ["gps", "nfc", "gps"], 0);
    expect(result).toEqual({
      rows: [
        {
          ...blank,
          attributeId: "multiselect-id",
          optionId: "gps",
          position: 0,
        },
        {
          ...blank,
          attributeId: "multiselect-id",
          optionId: "nfc",
          position: 0,
        },
      ],
    });
  });
});

describe("toProductAttributeRows", () => {
  const attributes = [definition("text"), definition("number")];

  it("keeps the given order as positions", () => {
    const result = toProductAttributeRows(
      [
        { attributeId: "number-id", value: 3 },
        { attributeId: "text-id", value: "Oak" },
      ],
      attributes,
    );
    expect(
      "rows" in result &&
        result.rows.map((row) => [row.attributeId, row.position]),
    ).toEqual([
      ["number-id", 0],
      ["text-id", 1],
    ]);
  });

  it("refuses unknown and repeated attributes", () => {
    expect(
      toProductAttributeRows([{ attributeId: "nope", value: "x" }], attributes),
    ).toEqual({ error: "An attribute no longer exists" });
    expect(
      toProductAttributeRows(
        [
          { attributeId: "text-id", value: "a" },
          { attributeId: "text-id", value: "b" },
        ],
        attributes,
      ),
    ).toEqual({ error: "text is set twice" });
  });
});

describe("toAttributeValueInputs", () => {
  it("reads stored rows back into one value per attribute", () => {
    const row = (
      attributeId: string,
      type: AttributeDefinition["type"],
      value: Partial<Omit<StoredAttributeValue, "attributeId" | "attribute">>,
    ): StoredAttributeValue => ({
      ...blank,
      attributeId,
      attribute: { type },
      ...value,
    });
    expect(
      toAttributeValueInputs([
        row("a", "text", { valueText: "Oak" }),
        row("b", "number", { valueNumber: { toString: () => "1.5" } }),
        row("c", "boolean", { valueBoolean: true }),
        row("d", "multiselect", { optionId: "gps" }),
        row("d", "multiselect", { optionId: "nfc" }),
        row("e", "select", { optionId: "wool" }),
      ]),
    ).toEqual([
      { attributeId: "a", value: "Oak" },
      { attributeId: "b", value: 1.5 },
      { attributeId: "c", value: true },
      { attributeId: "d", value: ["gps", "nfc"] },
      { attributeId: "e", value: ["wool"] },
    ]);
  });
});
