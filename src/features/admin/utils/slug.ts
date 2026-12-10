/**
 * Slugs for categories and brands. They appear in shop URLs
 * (`/products?category=<slug>`), so they are lower-case words joined by
 * dashes. Letters from any script are kept, so a Persian name gives a
 * Persian slug instead of an empty one.
 */

const SLUG_MAX_LENGTH = 80;

const SLUG_PATTERN = /^[\p{Ll}\p{Lo}\p{Nd}]+(?:-[\p{Ll}\p{Lo}\p{Nd}]+)*$/u;

/** `"Home & Kitchen"` → `"home-kitchen"`, `"Café Noir"` → `"cafe-noir"`. */
function slugify(value: string) {
  return (
    value
      // Drop Latin accents (é → e) without touching other scripts.
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .normalize("NFC")
      .toLowerCase()
      // Spaces, underscores and the Persian zero-width non-joiner split words.
      .replace(/[\s_‌]+/g, "-")
      .replace(/[^\p{L}\p{N}-]/gu, "")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, SLUG_MAX_LENGTH)
      .replace(/-$/, "")
  );
}

function isValidSlug(value: string) {
  return value.length <= SLUG_MAX_LENGTH && SLUG_PATTERN.test(value);
}

const SLUG_HINT = "Lower-case letters and numbers, joined by dashes";

export { isValidSlug, SLUG_HINT, SLUG_MAX_LENGTH, slugify };
