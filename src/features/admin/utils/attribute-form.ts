import type {
  AdminAttribute,
  AttributeType,
  AttributeValueInput,
} from "@/features/admin/types";
import {
  MAX_TEXT_LENGTH,
  hasOptions,
} from "@/features/admin/utils/attribute-values";

/** A stable React key for rows that have no id yet. */
const newKey = () => crypto.randomUUID();

/* ── The Attribute form (admin Attributes page) ─────────────────────────── */

type AttributeOptionDraft = { key: string; id?: string; value: string };

type AttributeFormValues = {
  name: string;
  type: AttributeType;
  unit: string;
  isFilterable: boolean;
  options: AttributeOptionDraft[];
};

/** What `admin.attributes.save` takes (without `id`). */
type AttributeInput = {
  name: string;
  type: AttributeType;
  unit: string | null;
  isFilterable: boolean;
  options: { id?: string; value: string }[];
};

type AttributeFormErrors = {
  name?: string;
  unit?: string;
  options?: string;
  /** By option key. */
  option?: Record<string, string>;
};

const MAX_NAME_LENGTH = 40;
const MAX_UNIT_LENGTH = 12;
const MAX_OPTION_LENGTH = 60;

function toAttributeFormValues(
  attribute?: AdminAttribute,
): AttributeFormValues {
  return {
    name: attribute?.name ?? "",
    type: attribute?.type ?? "select",
    unit: attribute?.unit ?? "",
    isFilterable: attribute?.isFilterable ?? true,
    options: attribute
      ? attribute.options.map((option) => ({
          key: option.id,
          id: option.id,
          value: option.value,
        }))
      : [{ key: newKey(), value: "" }],
  };
}

/**
 * Checks the form and builds the save input. Options only count for
 * `select` / `multiselect`, and a unit only for `number`.
 */
function validateAttributeForm(
  values: AttributeFormValues,
):
  | { success: true; data: AttributeInput }
  | { success: false; errors: AttributeFormErrors } {
  const errors: AttributeFormErrors = {};
  const name = values.name.trim();
  if (!name) errors.name = "Name is required";
  else if (name.length > MAX_NAME_LENGTH)
    errors.name = `Use at most ${MAX_NAME_LENGTH} characters`;

  const unit = values.type === "number" ? values.unit.trim() : "";
  if (unit.length > MAX_UNIT_LENGTH)
    errors.unit = `Use at most ${MAX_UNIT_LENGTH} characters`;

  const options: AttributeInput["options"] = [];
  if (hasOptions(values.type)) {
    const filled = values.options.filter((option) => option.value.trim());
    if (filled.length === 0) errors.options = "Add at least one value";
    const seen = new Set<string>();
    const optionErrors: Record<string, string> = {};
    for (const option of filled) {
      const value = option.value.trim();
      const key = value.toLowerCase();
      if (value.length > MAX_OPTION_LENGTH)
        optionErrors[option.key] =
          `Use at most ${MAX_OPTION_LENGTH} characters`;
      else if (seen.has(key))
        optionErrors[option.key] = `${value} is listed twice`;
      seen.add(key);
      options.push(option.id ? { id: option.id, value } : { value });
    }
    if (Object.keys(optionErrors).length > 0) errors.option = optionErrors;
  }

  if (Object.keys(errors).length > 0) return { success: false, errors };
  return {
    success: true,
    data: {
      name,
      type: values.type,
      unit: unit || null,
      isFilterable: values.isFilterable,
      options,
    },
  };
}

/* ── A Product's values (the product form's Attributes section) ─────────── */

/** One Attribute picked on the product form, with an input per type. */
type AttributeDraft = {
  attributeId: string;
  text: string;
  number: string;
  boolean: boolean;
  optionIds: string[];
};

function emptyAttributeDraft(attributeId: string): AttributeDraft {
  return { attributeId, text: "", number: "", boolean: true, optionIds: [] };
}

function toAttributeDrafts(
  values: AttributeValueInput[] = [],
): AttributeDraft[] {
  return values.map(({ attributeId, value }) => ({
    ...emptyAttributeDraft(attributeId),
    ...(typeof value === "string" ? { text: value } : {}),
    ...(typeof value === "number" ? { number: String(value) } : {}),
    ...(typeof value === "boolean" ? { boolean: value } : {}),
    ...(Array.isArray(value) ? { optionIds: value } : {}),
  }));
}

/** A plain decimal number as typed, e.g. `254`, `-3`, `1.5`. */
const NUMBER_PATTERN = /^-?\d+(\.\d+)?$/;

/**
 * The values to save, in the order shown. Drafts for Attributes that were
 * deleted meanwhile are dropped. Errors are keyed by Attribute id.
 */
function validateAttributeDrafts(
  drafts: AttributeDraft[],
  attributes: AdminAttribute[],
):
  | { success: true; data: AttributeValueInput[] }
  | { success: false; errors: Record<string, string> } {
  const byId = new Map(
    attributes.map((attribute) => [attribute.id, attribute]),
  );
  const data: AttributeValueInput[] = [];
  const errors: Record<string, string> = {};
  for (const draft of drafts) {
    const attribute = byId.get(draft.attributeId);
    if (!attribute) continue;
    const { attributeId } = draft;
    switch (attribute.type) {
      case "text": {
        const text = draft.text.trim();
        if (!text) errors[attributeId] = "Enter a value, or remove it";
        else if (text.length > MAX_TEXT_LENGTH)
          errors[attributeId] = `Use at most ${MAX_TEXT_LENGTH} characters`;
        else data.push({ attributeId, value: text });
        break;
      }
      case "number": {
        const raw = draft.number.trim();
        if (!NUMBER_PATTERN.test(raw))
          errors[attributeId] = "Enter a number, like 250 or 1.5";
        else data.push({ attributeId, value: Number(raw) });
        break;
      }
      case "boolean":
        data.push({ attributeId, value: draft.boolean });
        break;
      case "select":
      case "multiselect": {
        const allowed = new Set(attribute.options.map((option) => option.id));
        const ids = draft.optionIds.filter((id) => allowed.has(id));
        if (ids.length === 0)
          errors[attributeId] = "Choose a value, or remove it";
        else
          data.push({
            attributeId,
            value: attribute.type === "select" ? ids.slice(0, 1) : ids,
          });
        break;
      }
    }
  }
  if (Object.keys(errors).length > 0) return { success: false, errors };
  return { success: true, data };
}

export {
  emptyAttributeDraft,
  newKey,
  toAttributeDrafts,
  toAttributeFormValues,
  validateAttributeDrafts,
  validateAttributeForm,
  type AttributeDraft,
  type AttributeFormErrors,
  type AttributeFormValues,
  type AttributeInput,
  type AttributeOptionDraft,
};
