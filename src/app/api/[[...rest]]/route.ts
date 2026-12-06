import { router } from "@/lib/orpc/router";
import { SmartCoercionHandlerPlugin } from "@orpc/json-schema";
import { OpenAPIGenerator } from "@orpc/openapi";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { OpenAPIReferenceHandlerPlugin } from "@orpc/openapi/plugins";
import { RateLimitHandlerPlugin } from "@orpc/ratelimit";
import { ORPCError, onError } from "@orpc/server";
import { ZodToJsonSchemaConverter } from "@orpc/zod";

const zodToJsonSchema = new ZodToJsonSchemaConverter();

const generator = new OpenAPIGenerator({
  converters: [zodToJsonSchema],
});

const handler = new OpenAPIHandler(router, {
  interceptors: [
    onError((error) => {
      // Errors a procedure throws on purpose (401, 404, …) are API responses, not failures.
      if (error instanceof ORPCError && error.defined) return;
      // eslint-disable-next-line no-console
      console.error(error);
    }),
  ],
  plugins: [
    new RateLimitHandlerPlugin(),
    new SmartCoercionHandlerPlugin({
      converters: [zodToJsonSchema],
    }),
    new OpenAPIReferenceHandlerPlugin({
      spec: () =>
        generator.generate(router, {
          base: {
            info: {
              title: "Project API",
              version: "1.0.0",
            },
            servers: [{ url: "/api" }],
          },
        }),
    }),
  ],
});

async function handleRequest(request: Request) {
  const { matched, response } = await handler.handle(request, {
    prefix: "/api",
    context: {
      headers: request.headers,
      source: "external",
    },
  });

  if (matched) return response;

  return new Response("Not found", { status: 404 });
}

export {
  handleRequest as HEAD,
  handleRequest as GET,
  handleRequest as POST,
  handleRequest as PUT,
  handleRequest as PATCH,
  handleRequest as DELETE,
};
