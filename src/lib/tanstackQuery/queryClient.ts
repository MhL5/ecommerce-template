import { RPCJsonSerializer } from "@orpc/client";
import { createHydrationOptions } from "@orpc/tanstack-query";
import { environmentManager, QueryClient } from "@tanstack/react-query";

let browserQueryClient: QueryClient | undefined;

/**
 * A fresh query client per request on the server, a shared singleton in the browser.
 */
function getQueryClient(): QueryClient {
  if (environmentManager.isServer()) return createQueryClient();

  browserQueryClient ??= createQueryClient();
  return browserQueryClient;
}

const serializer = new RPCJsonSerializer();

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000, // > 0 to prevent immediate refetching on mount
      },
      ...createHydrationOptions(serializer),
    },
  });
}

export { getQueryClient };
