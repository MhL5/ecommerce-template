import { getClientIp } from "@/lib/client-ip";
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
    key: ({ context }) =>
      `${name}:${getClientIp(context.headers) ?? "unknown"}`,
  });
}

/** Loose limit applied to every procedure; tighten individual ones with `createRateLimit`. */
const rateLimit = createRateLimit({
  name: "global",
  maxRequests: 100,
  window: 60_000,
});

export { createRateLimit, rateLimit };
