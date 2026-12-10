import type {
  AttributeType,
  AttributeValue,
  AttributeValueInput,
} from "@/features/admin/types";

const ATTRIBUTE_TYPES: { value: AttributeType; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "boolean", label: "Yes / no" },
  { value: "select", label: "Choose one" },
  { value: "multiselect", label: "Choose several" },
];

/** Types whose values come from the Attribute's options. */
const hasOptions = (type: AttributeType) =>
  type === "select" || type === "multiselect";

const MAX_TEXT_LENGTH = 200;

/** What a value is checked against. */
type AttributeDefinition = {
  id: string;
  name: string;
  type: AttributeType;
  options: { id: string }[];
};

/** One `product_attribute_value` row; exactly one value column is set. */
type AttributeValueRow = {
  attributeId: string;
  valueText: string | null;
  valueNumber: number | null;
  valueBoolean: boolean | null;
  optionId: string | null;
  position: number;
};

const emptyRow = {
  valueText: null,
  valueNumber: null,
  valueBoolean: null,
  optionId: null,
};

/**
 * The rows that store `value` for one Attribute, or why it doesn't fit the
 * Attribute's type. Multiselect values get one row per option.
 */
function toAttributeValueRows(
  attribute: AttributeDefinition,
  value: AttributeValue,
  position: number,
): { rows: AttributeValueRow[] } | { error: string } {
  const row = { ...emptyRow, attributeId: attribute.id, position };
  const name = attribute.name;
  switch (attribute.type) {
    case "text": {
      const text = typeof value === "string" ? value.trim() : "";
      if (!text) return { error: `${name} needs some text` };
      if (text.length > MAX_TEXT_LENGTH)
        return {
          error: `${name} is longer than ${MAX_TEXT_LENGTH} characters`,
        };
      return { rows: [{ ...row, valueText: text }] };
    }
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value))
        return { error: `${name} needs a number` };
      return { rows: [{ ...row, valueNumber: value }] };
    case "boolean":
      if (typeof value !== "boolean")
        return { error: `${name} needs yes or no` };
      return { rows: [{ ...row, valueBoolean: value }] };
    case "select":
    case "multiselect": {
      const ids = Array.isArray(value) ? [...new Set(value)] : [];
      if (ids.length === 0) return { error: `Choose a value for ${name}` };
      if (attribute.type === "select" && ids.length > 1)
        return { error: `${name} takes one value` };
      const allowed = new Set(attribute.options.map((option) => option.id));
      if (ids.some((id) => !allowed.has(id)))
        return { error: `${name} has a value that no longer exists` };
      return { rows: ids.map((optionId) => ({ ...row, optionId })) };
    }
  }
}

/**
 * Rows for a Product's Attribute values, in the given order. Fails on the
 * first value that is unknown, repeated or doesn't fit its Attribute.
 */
function toProductAttributeRows(
  inputs: AttributeValueInput[],
  attributes: AttributeDefinition[],
): { rows: AttributeValueRow[] } | { error: string } {
  const byId = new Map(
    attributes.map((attribute) => [attribute.id, attribute]),
  );
  const seen = new Set<string>();
  const rows: AttributeValueRow[] = [];
  for (const [position, input] of inputs.entries()) {
    const attribute = byId.get(input.attributeId);
    if (!attribute) return { error: "An attribute no longer exists" };
    if (seen.has(attribute.id))
      return { error: `${attribute.name} is set twice` };
    seen.add(attribute.id);
    const result = toAttributeValueRows(attribute, input.value, position);
    if ("error" in result) return result;
    rows.push(...result.rows);
  }
  return { rows };
}

/** A stored row as read back from the database. */
type StoredAttributeValue = {
  attributeId: string;
  attribute: { type: AttributeType };
  valueText: string | null;
  valueNumber: { toString(): string } | null;
  valueBoolean: boolean | null;
  optionId: string | null;
};

/** Inverse of `toProductAttributeRows`: one value per Attribute, in order. */
function toAttributeValueInputs(
  rows: StoredAttributeValue[],
): AttributeValueInput[] {
  const values = new Map<string, AttributeValue>();
  for (const row of rows) {
    const type = row.attribute.type;
    if (hasOptions(type)) {
      const ids = values.get(row.attributeId);
      const list = Array.isArray(ids) ? ids : [];
      if (row.optionId) list.push(row.optionId);
      values.set(row.attributeId, list);
    } else if (type === "number" && row.valueNumber !== null)
      values.set(row.attributeId, Number(row.valueNumber.toString()));
    else if (type === "boolean" && row.valueBoolean !== null)
      values.set(row.attributeId, row.valueBoolean);
    else if (type === "text" && row.valueText !== null)
      values.set(row.attributeId, row.valueText);
  }
  return [...values].map(([attributeId, value]) => ({ attributeId, value }));
}

export {
  ATTRIBUTE_TYPES,
  hasOptions,
  MAX_TEXT_LENGTH,
  toAttributeValueInputs,
  toAttributeValueRows,
  toProductAttributeRows,
  type AttributeDefinition,
  type AttributeValueRow,
  type StoredAttributeValue,
};
