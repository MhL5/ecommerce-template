/**
 * Better Auth's user table needs a unique email, but accounts are identified
 * by their mobile number and email is an optional profile field. Accounts
 * without an email get `<mobile>@mobile.invalid`: `.invalid` is reserved
 * (RFC 2606), so it can never be delivered to, and the UI never shows it.
 */
const PLACEHOLDER_EMAIL_DOMAIN = "mobile.invalid";

function placeholderEmail(mobile: string) {
  return `${mobile}@${PLACEHOLDER_EMAIL_DOMAIN}`;
}

function isPlaceholderEmail(email: string) {
  return email.toLowerCase().endsWith(`@${PLACEHOLDER_EMAIL_DOMAIN}`);
}

/** The email a person gave us, or `null` for the placeholder. */
function profileEmail(email: string | null | undefined): string | null {
  return email && !isPlaceholderEmail(email) ? email : null;
}

/**
 * New accounts are named after their mobile number until the Customer gives
 * a name, so a name equal to the mobile number means "no name yet".
 */
function hasDisplayName(user: { name: string; mobile: string | null }) {
  return user.name.trim() !== "" && user.name !== user.mobile;
}

/** `09123456789` → `0912 345 6789`; anything else is returned as is. */
function formatMobile(mobile: string) {
  const match = /^(09\d{2})(\d{3})(\d{4})$/.exec(mobile);
  return match ? `${match[1]} ${match[2]} ${match[3]}` : mobile;
}

export {
  PLACEHOLDER_EMAIL_DOMAIN,
  formatMobile,
  hasDisplayName,
  isPlaceholderEmail,
  placeholderEmail,
  profileEmail,
};
