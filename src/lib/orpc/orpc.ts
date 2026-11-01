import type { RouterClient } from "@orpc/server";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import type { router } from "./router";

const link = new RPCLink({
  // In the browser, requests go to the page's own origin.
  // During SSR there is no window, so point at the server itself.
  origin: typeof window !== "undefined" ? undefined : "http://localhost:3000",
  url: "/rpc", // <- must match the route handler's prefix
  headers: async () => {
    if (typeof window !== "undefined") {
      return {};
    }

    // During SSR, forward the incoming request's headers (cookies, auth, ...)
    const { headers } = await import("next/headers");
    return await headers();
  },
});

const client: RouterClient<typeof router> = createORPCClient(link);

const orpc = createTanstackQueryUtils(client);

export { orpc, client };
