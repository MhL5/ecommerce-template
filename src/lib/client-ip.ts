/**
 * The client IP as seen by the proxy in front of the app, or `null` when the
 * request carries none (e.g. server-side calls).
 *
 * Assumes exactly one trusted proxy (Vercel, nginx, a load balancer) that appends
 * the connecting IP to `x-forwarded-for`. Earlier entries are client-supplied and
 * can be forged, so only the last one is used.
 */
function getClientIp(headers: Headers | null | undefined): string | null {
  if (!headers) return null;
  const forwarded = headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((ip) => ip.trim())
    .filter(Boolean)
    .at(-1);

  return forwarded || headers.get("x-real-ip")?.trim() || null;
}

export { getClientIp };
