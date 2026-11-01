import { os } from "@orpc/server";
import { z } from "zod";
import { rateLimit } from "./middleware/rateLimit";
import type { OrpcContext } from "./types";

/**
 * Every common oRPC error code. HTTP statuses come from oRPC's built-in map,
 * so only the default messages are set here.
 */
const base = os
  .$context<OrpcContext>()
  .errors({
    BAD_REQUEST: {
      message: "The request is invalid",
    },
    UNAUTHORIZED: {
      message: "Authentication is required",
    },
    PAYMENT_REQUIRED: {
      message: "Payment is required to continue",
    },
    FORBIDDEN: {
      message: "You do not have access to this resource",
    },
    NOT_FOUND: {
      message: "The resource was not found",
    },
    METHOD_NOT_SUPPORTED: {
      message: "This method is not supported",
    },
    NOT_ACCEPTABLE: {
      message: "The requested response format is not available",
    },
    TIMEOUT: {
      message: "The request timed out",
    },
    CONFLICT: {
      message: "The resource already exists",
    },
    GONE: {
      message: "The resource is no longer available",
    },
    LENGTH_REQUIRED: {
      message: "The request must include a content length",
    },
    PRECONDITION_FAILED: {
      message: "The resource has changed since it was last read",
    },
    PAYLOAD_TOO_LARGE: {
      message: "The request is too large",
    },
    UNSUPPORTED_MEDIA_TYPE: {
      message: "The content type is not supported",
    },
    UNPROCESSABLE_CONTENT: {
      message: "The request could not be processed",
    },
    PRECONDITION_REQUIRED: {
      message: "The request must be conditional",
    },
    TOO_MANY_REQUESTS: {
      message: "Too many requests",
      // Matches the data the rate limit middleware attaches to the error.
      data: z.object({
        limit: z.number().optional(),
        remaining: z.number().optional(),
        /** Unix timestamp in milliseconds. */
        reset: z.number().optional(),
      }),
    },
    CLIENT_CLOSED_REQUEST: {
      message: "The client closed the request",
    },
    INTERNAL_SERVER_ERROR: {
      message: "Something went wrong",
    },
    NOT_IMPLEMENTED: {
      message: "This feature is not implemented yet",
    },
    BAD_GATEWAY: {
      message: "An upstream service returned an invalid response",
    },
    SERVICE_UNAVAILABLE: {
      message: "The service is temporarily unavailable",
    },
    GATEWAY_TIMEOUT: {
      message: "An upstream service took too long to respond",
    },
  } as const)
  .use(rateLimit);

export const router = base.router({});
