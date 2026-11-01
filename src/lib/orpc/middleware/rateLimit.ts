import { type RateLimiter, ratelimit } from "@orpc/ratelimit";
import { MemoryRateLimiter } from "@orpc/ratelimit/memory";

import type { OrpcContext } from "../types";

type RateLimitOptions = {
  /** Unique per limiter; requests are counted separately for each name. */
  name: string;
  maxRequests: number;
  /** Window length in milliseconds. */
  window: number;
};

declare global {
  var $rateLimiters: Map<string, MemoryRateLimiter> | undefined;
}

/**
 * In-memory only: counts live in this process, so they are not shared between
 * instances and reset on restart. Kept on globalThis so dev HMR doesn't reset them.
 */
globalThis.$rateLimiters ??= new Map();
const limiters = globalThis.$rateLimiters;

/** Lets calls through without counting them. */
const unlimited: RateLimiter = {
  limit: async () => ({ success: true }),
};

/**
 * The client IP as seen by the proxy in front of the app.
 *
 * Assumes exactly one trusted proxy (Vercel, nginx, a load balancer) that appends
 * the connecting IP to `x-forwarded-for`. Earlier entries are client-supplied and
 * can be forged, so only the last one is used.
 */
function getClientIp(headers: Headers): string {
  const forwarded = headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((ip) => ip.trim())
    .filter(Boolean)
    .at(-1);

  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}

function createRateLimit({ name, maxRequests, window }: RateLimitOptions) {
  let limiter = limiters.get(name);
  if (!limiter) {
    limiter = new MemoryRateLimiter({ maxRequests, window });
    limiters.set(name, limiter);
  }

  return ratelimit<OrpcContext, unknown>({
    // Server-side calls (RSC/SSR via the router client) are made by our own
    // render, not directly by the user, so they don't count against the limit.
    limiter: ({ context }) =>
      context.source === "internal" ? unlimited : limiter,
    key: ({ context }) => `${name}:${getClientIp(context.headers)}`,
  });
}

/** Loose limit applied to every procedure; tighten individual ones with `createRateLimit`. */
const rateLimit = createRateLimit({
  name: "global",
  maxRequests: 100,
  window: 60_000,
});

export { createRateLimit, rateLimit };
