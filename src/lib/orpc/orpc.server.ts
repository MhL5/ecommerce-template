import { createRouterClient } from "@orpc/server";
import { headers } from "next/headers";
import "server-only";

import { router } from "./router";

/**
 * Server-side client: calls procedures directly instead of over HTTP during
 * SSR. Imported once from the root layout so `orpc.ts` can pick it up.
 */
globalThis.$client = createRouterClient(router, {
  /**
   * Because this client instance is shared across all requests,
   * only include context that's safe to reuse globally.
   * For per-request context, use middleware context or pass a function as the initial context.
   */
  context: async () => ({
    headers: await headers(),
    source: "internal" as const,
  }),
});
