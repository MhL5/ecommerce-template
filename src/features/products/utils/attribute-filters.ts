import type { FilterableAttribute, Product } from "@/features/products/types";

/**
 * Attribute filters travel as one URL param per Attribute, named by its slug:
 * `attr_material=Wool&attr_material=Leather` (any of them), `attr_waterproof=yes`,
 * or `attr_weight=100..300` (either end may be left out: `100..`, `..300`).
 * Values repeat instead of being comma-joined because text values may hold
 * commas.
 */
const ATTRIBUTE_PARAM_PREFIX = "attr_";

type AttributeFilters = Record<string, string[]>;
type Range = { min: number | null; max: number | null };

const BOOLEAN_LABELS: Record<string, string> = { yes: "Yes", no: "No" };

function parseAttributeParams(
  params: Record<string, string | string[] | undefined>,
): AttributeFilters {
  const filters: AttributeFilters = {};
  for (const [key, raw] of Object.entries(params)) {
    if (!key.startsWith(ATTRIBUTE_PARAM_PREFIX)) continue;
    const slug = key.slice(ATTRIBUTE_PARAM_PREFIX.length);
    const values = [
      ...new Set(
        (Array.isArray(raw) ? raw : raw ? [raw] : [])
          .map((value) => value.trim())
          .filter(Boolean),
      ),
    ];
    if (slug && values.length > 0) filters[slug] = values;
  }
  return filters;
}

/** Adds the params for `filters` in a stable (slug) order. */
function appendAttributeParams(
  params: URLSearchParams,
  filters: AttributeFilters = {},
) {
  for (const slug of Object.keys(filters).sort())
    for (const value of filters[slug] ?? [])
      params.append(`${ATTRIBUTE_PARAM_PREFIX}${slug}`, value);
}

const number = (value: string) => {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/** `"100..300"` → `{ min: 100, max: 300 }`; `null` when it isn't a range. */
function parseRange(value: string | undefined): Range | null {
  const parts = value?.split("..");
  if (parts?.length !== 2) return null;
  const min = number(parts[0]!);
  const max = number(parts[1]!);
  if (min === undefined || max === undefined) return null;
  if (min === null && max === null) return null;
  if (min !== null && max !== null && min > max) return { min: max, max: min };
  return { min, max };
}

function formatRange({ min, max }: Range) {
  return `${min ?? ""}..${max ?? ""}`;
}

/**
 * Keeps only filters for Attributes that are filterable now, with values that
 * can match: known options, `yes` / `no`, or a valid range. Old links to an
 * Attribute that was removed or hidden then show everything instead of
 * nothing.
 */
function knownAttributeFilters(
  filters: AttributeFilters,
  attributes: FilterableAttribute[],
): AttributeFilters {
  const known: AttributeFilters = {};
  for (const attribute of attributes) {
    const values = filters[attribute.slug];
    if (!values?.length) continue;
    let kept: string[];
    switch (attribute.type) {
      case "number": {
        const range = parseRange(values[0]);
        kept = range ? [formatRange(range)] : [];
        break;
      }
      case "boolean":
        kept = values.filter((value) => value in BOOLEAN_LABELS);
        break;
      case "select":
      case "multiselect":
        kept = values.filter((value) => attribute.options.includes(value));
        break;
      case "text":
        kept = values;
        break;
    }
    if (kept.length > 0) known[attribute.slug] = kept;
  }
  return known;
}

/** Whether a Product passes every Attribute filter (expects known filters). */
function matchesAttributeFilters(product: Product, filters: AttributeFilters) {
  for (const [slug, accepted] of Object.entries(filters)) {
    if (accepted.length === 0) continue;
    const value = product.facetValues[slug];
    if (value === undefined) return false;
    if (typeof value === "number") {
      const range = parseRange(accepted[0]);
      if (!range) continue;
      if (range.min !== null && value < range.min) return false;
      if (range.max !== null && value > range.max) return false;
    } else if (!value.some((entry) => accepted.includes(entry))) return false;
  }
  return true;
}

/** A slider step giving about 100 stops, rounded to 1, 2 or 5 × 10ⁿ. */
function rangeStep(min: number, max: number) {
  const raw = (max - min) / 100;
  if (raw <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].find((n) => n * magnitude >= raw)! * magnitude;
  // Whole-number data never needs fractional steps.
  return Number.isInteger(min) && Number.isInteger(max)
    ? Math.max(1, Math.round(step))
    : step;
}

/** How a facet value reads in the sidebar and in filter chips. */
function attributeValueLabel(attribute: { type: string }, value: string) {
  return attribute.type === "boolean"
    ? (BOOLEAN_LABELS[value] ?? value)
    : value;
}

function formatAttributeRange(range: Range, unit: string | null) {
  const suffix = unit ? ` ${unit}` : "";
  if (range.min !== null && range.max !== null)
    return `${range.min}–${range.max}${suffix}`;
  if (range.min !== null) return `${range.min}${suffix} or more`;
  return `Up to ${range.max}${suffix}`;
}

export {
  ATTRIBUTE_PARAM_PREFIX,
  appendAttributeParams,
  attributeValueLabel,
  formatAttributeRange,
  formatRange,
  knownAttributeFilters,
  matchesAttributeFilters,
  parseAttributeParams,
  parseRange,
  rangeStep,
  type AttributeFilters,
  type Range,
};
