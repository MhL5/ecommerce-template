import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { RouterClient } from "@orpc/server";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";

import type { router } from "./router";

declare global {
  var $client: RouterClient<typeof router> | undefined;
}

const link = new RPCLink({
  // Requests go to the page's own origin. On the server `orpc.server.ts`
  // installs a direct client, so this link only runs in the browser.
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

export { client, orpc };
