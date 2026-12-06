import { router } from "@/lib/orpc/router";
import { RateLimitHandlerPlugin } from "@orpc/ratelimit";
import { ORPCError, onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";

const handler = new RPCHandler(router, {
  interceptors: [
    onError((error) => {
      // Errors a procedure throws on purpose (401, 404, …) are API responses, not failures.
      if (error instanceof ORPCError && error.defined) return;
      // eslint-disable-next-line no-console
      console.error(error);
    }),
  ],
  plugins: [new RateLimitHandlerPlugin()],
});

async function handleRequest(request: Request) {
  const { response } = await handler.handle(request, {
    prefix: "/rpc",
    context: {
      headers: request.headers,
      source: "external",
    },
  });

  return response ?? new Response("Not found", { status: 404 });
}

export {
  handleRequest as HEAD,
  handleRequest as GET,
  handleRequest as POST,
  handleRequest as PUT,
  handleRequest as PATCH,
  handleRequest as DELETE,
};
