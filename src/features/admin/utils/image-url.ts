/**
 * Hosts the shop can show images from. Must match `images.remotePatterns`
 * in `next.config.ts`, or `next/image` refuses the URL and the page breaks.
 * Uploads (S3) will add their own host.
 */
const IMAGE_HOSTS = ["images.pexels.com"];

const IMAGE_URL_HINT = `An https link from ${IMAGE_HOSTS.join(", ")}`;

/** An https URL on an allowed host. Empty is allowed (no image). */
function isAllowedImageUrl(value: string) {
  if (value === "") return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && IMAGE_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
}

export { IMAGE_URL_HINT, isAllowedImageUrl };
