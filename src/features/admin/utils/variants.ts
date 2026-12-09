/**
 * Pure rules for a Product's Options and the Variants generated from them.
 * Shared by the admin form (to show the Variant table) and the server (to
 * write it), so both agree on which row a combination reuses.
 *
 * A combination is one Option Value per Option, identified by the value keys
 * (database ids, or form keys for values not saved yet). A Product without
 * Options has exactly one, empty, combination: its Default Variant.
 */

/** Options per Product; three covers Color × Size × Material. */
const MAX_OPTIONS = 3;
/** Combinations per Product, so the admin table and a save stay manageable. */
const MAX_VARIANTS = 100;

/** Every combination of one value per option, in option then value order. */
function combinations<T>(options: readonly (readonly T[])[]): T[][] {
  return options.reduce<T[][]>(
    (combos, values) =>
      combos.flatMap((combo) => values.map((value) => [...combo, value])),
    [[]],
  );
}

/** The same key for the same set of values, whatever the option order. */
function combinationKey(valueKeys: readonly string[]) {
  return [...valueKeys].sort().join("|");
}

/** Display name of a Variant, e.g. "Red / XL"; "" for the Default Variant. */
function variantTitle(values: readonly string[]) {
  return values.join(" / ");
}

type NamedRow = { id: string; name: string };
type NamedInput = { id?: string | undefined; name: string };

/**
 * Which existing row each input keeps: the row with its `id` (a rename), else
 * an unclaimed row with the same name (a value removed and added back). `null`
 * means the input is new. Rows no input claims are being removed.
 */
function matchRows(
  existing: readonly NamedRow[],
  inputs: readonly NamedInput[],
): (string | null)[] {
  const claimed = new Set<string>();
  const ids = new Set(existing.map((row) => row.id));
  const matches = inputs.map((input) => {
    if (input.id && ids.has(input.id) && !claimed.has(input.id)) {
      claimed.add(input.id);
      return input.id;
    }
    return null;
  });
  return matches.map((match, index) => {
    if (match) return match;
    const row = existing.find(
      (candidate) =>
        candidate.name === inputs[index]!.name && !claimed.has(candidate.id),
    );
    if (!row) return null;
    claimed.add(row.id);
    return row.id;
  });
}

type ExistingVariant = {
  id: string;
  /** The Option Values the row is linked to; none for a Default Variant. */
  valueKeys: readonly string[];
  isActive: boolean;
};

type VariantPlan = {
  /** One per combination, in order, with the existing row it reuses. */
  combinations: { valueKeys: string[]; variantId: string | null }[];
  /** Active rows whose combination no longer exists. They are never deleted. */
  deactivate: string[];
};

/**
 * Matches the combinations of the given options to existing Variants. A row
 * is reused only when it has exactly the combination's values, so adding or
 * removing an Option retires every row and a combination that comes back
 * (a value re-added, an Option removed again) gets its old row back.
 */
function planVariants(
  options: readonly (readonly string[])[],
  existing: readonly ExistingVariant[],
): VariantPlan {
  // Active rows first, so a duplicate inactive row never wins over a live one.
  const byKey = new Map<string, string>();
  for (const variant of [...existing].sort(
    (a, b) => Number(b.isActive) - Number(a.isActive),
  )) {
    const key = combinationKey(variant.valueKeys);
    if (!byKey.has(key)) byKey.set(key, variant.id);
  }

  const planned = combinations(options).map((valueKeys) => ({
    valueKeys,
    variantId: byKey.get(combinationKey(valueKeys)) ?? null,
  }));
  const kept = new Set(planned.map((combo) => combo.variantId));
  return {
    combinations: planned,
    deactivate: existing
      .filter((variant) => variant.isActive && !kept.has(variant.id))
      .map((variant) => variant.id),
  };
}

/**
 * Why a list of Variants (each given by its value names, in option order)
 * doesn't cover every combination of the options exactly once, or `null`.
 */
function combinationProblem(
  options: readonly (readonly string[])[],
  variants: readonly (readonly string[])[],
): string | null {
  const expected = new Set(
    combinations(options).map((values) => JSON.stringify(values)),
  );
  const seen = new Set<string>();
  for (const values of variants) {
    const key = JSON.stringify(values);
    if (!expected.has(key))
      return `“${variantTitle(values) || "Default"}” is not a combination of the options`;
    if (seen.has(key))
      return `“${variantTitle(values) || "Default"}” is listed twice`;
    seen.add(key);
  }
  if (seen.size !== expected.size)
    return "Every combination of the options needs a variant";
  return null;
}

export {
  MAX_OPTIONS,
  MAX_VARIANTS,
  combinationKey,
  combinationProblem,
  combinations,
  matchRows,
  planVariants,
  variantTitle,
  type ExistingVariant,
  type VariantPlan,
};
