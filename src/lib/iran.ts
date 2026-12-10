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
 * Invisible Unicode format marks that copy-paste can carry along: ZWNJ/ZWJ,
 * LRM/RLM and the bidi embedding, override and isolate controls. `\s` does not
 * match them.
 */
const FORMAT_MARKS = /[\u200c-\u200f\u202a-\u202e\u2066-\u2069]/g;

/**
 * Normalises an Iranian mobile number to `09XXXXXXXXX`, or returns `null` if
 * it is not one. Accepts Persian/Arabic digits, spaces, dashes, brackets,
 * invisible bidi marks and the `+98`, `0098`, `98` and `0` prefixes.
 */
function normalizeIranMobile(input: string): string | null {
  const compact = toLatinDigits(input)
    .replace(FORMAT_MARKS, "")
    .replace(/[\s\-()]/g, "");
  const match = /^(?:\+98|0098|98|0)?(9\d{9})$/.exec(compact);
  return match ? `0${match[1]}` : null;
}

/** Normalises a 10-digit Iranian postal code, or returns `null`. */
function normalizeIranPostalCode(input: string): string | null {
  const compact = toLatinDigits(input)
    .replace(FORMAT_MARKS, "")
    .replace(/[\s-]/g, "");
  return /^\d{10}$/.test(compact) ? compact : null;
}

/** Iran's 31 provinces, as stored on addresses and shown to shoppers. */
const IRAN_PROVINCES = [
  "آذربایجان شرقی",
  "آذربایجان غربی",
  "اردبیل",
  "اصفهان",
  "البرز",
  "ایلام",
  "بوشهر",
  "تهران",
  "چهارمحال و بختیاری",
  "خراسان جنوبی",
  "خراسان رضوی",
  "خراسان شمالی",
  "خوزستان",
  "زنجان",
  "سمنان",
  "سیستان و بلوچستان",
  "فارس",
  "قزوین",
  "قم",
  "کردستان",
  "کرمان",
  "کرمانشاه",
  "کهگیلویه و بویراحمد",
  "گلستان",
  "گیلان",
  "لرستان",
  "مازندران",
  "مرکزی",
  "هرمزگان",
  "همدان",
  "یزد",
] as const;

type IranProvince = (typeof IRAN_PROVINCES)[number];

/**
 * Returns the matching entry of `IRAN_PROVINCES`, or `null`. Trims, collapses
 * spaces and accepts the Arabic yeh and kaf (ي, ك) for the Persian ones.
 */
function normalizeIranProvince(input: string): IranProvince | null {
  const name = input
    .trim()
    .replace(/\s+/g, " ")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک");
  return IRAN_PROVINCES.find((province) => province === name) ?? null;
}

export {
  IRAN_PROVINCES,
  normalizeIranMobile,
  normalizeIranPostalCode,
  normalizeIranProvince,
  toLatinDigits,
  type IranProvince,
};
