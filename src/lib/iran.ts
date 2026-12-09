const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Replaces Persian and Arabic-Indic digits with ASCII digits. */
function toLatinDigits(input: string) {
  return input.replace(/[۰-۹٠-٩]/g, (digit) => {
    const persian = PERSIAN_DIGITS.indexOf(digit);
    return String(persian >= 0 ? persian : ARABIC_DIGITS.indexOf(digit));
  });
}

/**
 * Normalises an Iranian mobile number to `09XXXXXXXXX`, or returns `null` if
 * it is not one. Accepts Persian/Arabic digits, spaces, dashes, brackets and
 * the `+98`, `0098`, `98` and `0` prefixes.
 */
function normalizeIranMobile(input: string): string | null {
  const compact = toLatinDigits(input).replace(/[\s\-()]/g, "");
  const match = /^(?:\+98|0098|98|0)?(9\d{9})$/.exec(compact);
  return match ? `0${match[1]}` : null;
}

/** Normalises a 10-digit Iranian postal code, or returns `null`. */
function normalizeIranPostalCode(input: string): string | null {
  const compact = toLatinDigits(input).replace(/[\s-]/g, "");
  return /^\d{10}$/.test(compact) ? compact : null;
}

export { normalizeIranMobile, normalizeIranPostalCode, toLatinDigits };
