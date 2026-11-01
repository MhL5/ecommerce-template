import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { RouterClient } from "@orpc/server";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";

import type { router } from "./router";

if (import.meta.env.SSR) await import("./orpc.server");

declare global {
  var $client: RouterClient<typeof router> | undefined;
}

const link = new RPCLink({
  // In the browser, requests go to the page's own origin.
  // During SSR there is no window, so point at the server itself.
  origin: () => {
    if (typeof window === "undefined")
      throw new Error("This link is not allowed on the server side.");

    return window.location.origin;
  },
  url: "/rpc",
});

const client: RouterClient<typeof router> =
  globalThis.$client ?? createORPCClient(link);

const orpc = createTanstackQueryUtils(client);

export { orpc };
