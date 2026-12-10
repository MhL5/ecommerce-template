/**
 * "Alex Morgan" → "AM" (at most two letters). Words that don't start with a
 * letter are skipped, so a mobile number gives "".
 */
function initials(name: string) {
  return name
    .split(/\s+/)
    .filter((part) => /^\p{L}/u.test(part))
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export { initials };
