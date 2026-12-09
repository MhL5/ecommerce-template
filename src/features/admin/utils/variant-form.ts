import type { AdminOption, AdminProduct } from "@/features/admin/types";
import {
  type VariantFormErrors,
  type VariantFormOutput,
  type VariantFormValues,
  centsToField,
  validateVariantForm,
} from "@/features/admin/utils/product-form";
import {
  MAX_VARIANTS,
  combinationKey,
  combinations,
  matchRows,
  variantTitle,
} from "@/features/admin/utils/variants";

/**
 * The Options and Variants part of the product form. Options are edited as
 * drafts; the Variant table is derived from them on every render, and each
 * row's typed values are kept by combination key so they survive edits to
 * the options (renaming a value keeps its key, so its rows keep their data).
 */

type OptionValueDraft = {
  /** Form key; the database id for values loaded from the product. */
  key: string;
  id?: string;
  value: string;
};

type OptionDraft = {
  key: string;
  id?: string;
  name: string;
  values: OptionValueDraft[];
};

/**
 * A draft with the key of the saved row it will be stored in (`matchKey`),
 * which can change as the admin types; `key` stays put for React and errors.
 */
type ResolvedOption = OptionDraft & {
  matchKey: string;
  values: (OptionValueDraft & { matchKey: string })[];
};

type VariantSetupDraft = {
  options: OptionDraft[];
  /** Typed rows by combination key ("" for the Default Variant). */
  variants: Record<string, VariantFormValues>;
};

/** A row of the Variant table. */
type VariantRow = {
  key: string;
  title: string;
  /** Value names in option order, as the server expects them. */
  values: string[];
  draft: VariantFormValues;
};

let nextKey = 0;
/** A key for an option or value that isn't saved yet. */
function newKey() {
  nextKey += 1;
  return `new-${nextKey}`;
}

const emptyVariant = (price = ""): VariantFormValues => ({
  sku: "",
  price,
  compareAtPrice: "",
  stock: "0",
  isActive: true,
});

/** The form's starting point: active options, and every Variant's values. */
function toVariantSetupDraft(product?: AdminProduct): VariantSetupDraft {
  const setup = product?.variantSetup ?? { options: [], variants: [] };
  const options = setup.options
    .filter((option) => option.isActive)
    .map((option) => ({
      key: option.id,
      id: option.id,
      name: option.name,
      values: option.values
        .filter((value) => value.isActive)
        .map((value) => ({ key: value.id, id: value.id, value: value.value })),
    }));

  // Combinations on show now keep their state; one that comes back after an
  // option change starts active again.
  const current = new Set(
    combinations(options.map((option) => option.values.map((v) => v.key))).map(
      combinationKey,
    ),
  );
  const variants: Record<string, VariantFormValues> = {};
  for (const variant of [...setup.variants].sort(
    (a, b) => Number(b.isActive) - Number(a.isActive),
  )) {
    const key = combinationKey(variant.valueIds);
    variants[key] ??= {
      sku: variant.sku ?? "",
      price: centsToField(variant.price),
      compareAtPrice: centsToField(variant.compareAtPrice),
      stock: String(variant.stock),
      isActive: current.has(key) ? variant.isActive : true,
    };
  }
  return { options, variants };
}

/**
 * Gives each draft the key of the saved row it will be stored in, exactly
 * as the server matches them: by id, else by name. So an option or value
 * removed and added back finds its old Variants again.
 */
function resolveOptions(
  drafts: OptionDraft[],
  saved: AdminOption[],
): ResolvedOption[] {
  const optionIds = matchRows(
    saved.map((option) => ({ id: option.id, name: option.name })),
    drafts.map((draft) => ({ id: draft.id, name: draft.name.trim() })),
  );
  return drafts.map((draft, index) => {
    const savedValues =
      saved.find((option) => option.id === optionIds[index])?.values ?? [];
    const valueIds = matchRows(
      savedValues.map((value) => ({ id: value.id, name: value.value })),
      draft.values.map((value) => ({ id: value.id, name: value.value.trim() })),
    );
    return {
      ...draft,
      matchKey: optionIds[index] ?? draft.key,
      values: draft.values.map((value, i) => ({
        ...value,
        matchKey: valueIds[i] ?? value.key,
      })),
    };
  });
}

/**
 * Every combination of the (resolved) options as a table row. Rows nobody
 * has typed into yet start with the first typed row's price.
 */
function variantRows(
  options: ResolvedOption[],
  drafts: Record<string, VariantFormValues>,
): VariantRow[] {
  const combos = combinations(options.map((option) => option.values)).map(
    (values) => ({
      key: combinationKey(values.map((value) => value.matchKey)),
      values: values.map((value) => value.value.trim()),
    }),
  );
  const firstPrice =
    combos.map((combo) => drafts[combo.key]?.price).find(Boolean) ?? "";
  return combos.map((combo) => ({
    ...combo,
    title: variantTitle(combo.values),
    draft: drafts[combo.key] ?? emptyVariant(firstPrice),
  }));
}

/** How many Variants the options make, without building them. */
function combinationCount(options: OptionDraft[]) {
  return options.reduce((count, option) => count * option.values.length, 1);
}

type OptionErrors = {
  name?: string;
  /** About the value list as a whole, e.g. "Add at least one value". */
  values?: string;
  /** By value key. */
  value?: Record<string, string>;
};

type VariantSetupErrors = {
  /** By option key. */
  options: Record<string, OptionErrors>;
  /** By combination key. */
  variants: Record<string, VariantFormErrors>;
  /** About the setup as a whole. */
  general?: string;
};

type VariantSetupOutput = {
  options: {
    id?: string;
    name: string;
    values: { id?: string; value: string }[];
  }[];
  variants: (Omit<VariantFormOutput, "sku"> & {
    sku: string | null;
    values: string[];
  })[];
};

const isEmpty = (errors: VariantSetupErrors) =>
  !errors.general &&
  Object.keys(errors.options).length === 0 &&
  Object.keys(errors.variants).length === 0;

function duplicates(names: string[]) {
  const seen = new Set<string>();
  return names.map((name) => {
    const key = name.trim().toLowerCase();
    const twice = seen.has(key);
    seen.add(key);
    return twice;
  });
}

/** Checks the options and every Variant row; returns what to save. */
function validateVariantSetup(
  options: ResolvedOption[],
  drafts: Record<string, VariantFormValues>,
):
  | { success: true; data: VariantSetupOutput }
  | { success: false; errors: VariantSetupErrors } {
  const errors: VariantSetupErrors = { options: {}, variants: {} };

  const repeatedOption = duplicates(options.map((option) => option.name));
  options.forEach((option, index) => {
    const optionErrors: OptionErrors = {};
    if (!option.name.trim()) optionErrors.name = "Name the option";
    else if (repeatedOption[index])
      optionErrors.name = "Another option has this name";
    if (option.values.length === 0)
      optionErrors.values = "Add at least one value";
    const repeatedValue = duplicates(option.values.map((v) => v.value));
    option.values.forEach((value, i) => {
      const problem = !value.value.trim()
        ? "Enter a value or remove it"
        : repeatedValue[i]
          ? "Already listed"
          : undefined;
      if (problem) (optionErrors.value ??= {})[value.key] = problem;
    });
    if (Object.keys(optionErrors).length > 0)
      errors.options[option.key] = optionErrors;
  });
  if (!isEmpty(errors)) return { success: false, errors };

  const count = combinationCount(options);
  if (count > MAX_VARIANTS)
    return {
      success: false,
      errors: {
        ...errors,
        general: `These options make ${count} variants; the limit is ${MAX_VARIANTS}`,
      },
    };

  const variants: VariantSetupOutput["variants"] = [];
  for (const row of variantRows(options, drafts)) {
    const result = validateVariantForm(row.draft);
    if (!result.success) errors.variants[row.key] = result.errors;
    else variants.push({ ...result.data, values: row.values });
  }
  if (isEmpty(errors) && !variants.some((variant) => variant.isActive))
    errors.general = "Keep at least one variant active";
  if (!isEmpty(errors)) return { success: false, errors };

  return {
    success: true,
    data: {
      options: options.map((option) => ({
        ...(option.id ? { id: option.id } : {}),
        name: option.name.trim(),
        values: option.values.map((value) => ({
          ...(value.id ? { id: value.id } : {}),
          value: value.value.trim(),
        })),
      })),
      variants,
    },
  };
}

export {
  combinationCount,
  emptyVariant,
  newKey,
  resolveOptions,
  toVariantSetupDraft,
  validateVariantSetup,
  variantRows,
  type OptionDraft,
  type OptionErrors,
  type OptionValueDraft,
  type ResolvedOption,
  type VariantRow,
  type VariantSetupDraft,
  type VariantSetupErrors,
};
