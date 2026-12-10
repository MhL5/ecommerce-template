import {
  VERIFICATION_CODE_RATE_LIMITED,
  verificationCodeWaitMessage,
} from "@/features/auth/utils/verification-code";
import { getClientIp } from "@/lib/client-ip";
import { normalizeIranMobile } from "@/lib/iran";
import {
  VerificationCodeRateLimitError,
  assertCanRequestVerificationCode,
} from "@/lib/sms";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";

/** `phoneNumber` plugin endpoints whose body carries a mobile number. */
const MOBILE_PATHS = new Set([
  "/phone-number/send-otp",
  "/phone-number/verify",
  "/phone-number/request-password-reset",
  "/phone-number/reset-password",
  "/sign-in/phone-number",
]);

/** Endpoints that send a Verification Code by SMS. */
const SENDS_CODE_PATHS = new Set([
  "/phone-number/send-otp",
  "/phone-number/request-password-reset",
]);

/**
 * Runs before Better Auth's `phoneNumber` endpoints:
 * - normalises the mobile number (`+98 912…`, Persian digits, …) to
 *   `09XXXXXXXXX`, the form accounts are stored with, and rejects anything
 *   that isn't an Iranian mobile number;
 * - checks the Verification Code rate limits before a code is generated and
 *   sent, so a blocked request never replaces a code already sent.
 */
function mobileIdentity() {
  return {
    id: "mobile-identity",
    hooks: {
      before: [
        {
          matcher: (ctx) =>
            !!ctx.path &&
            MOBILE_PATHS.has(ctx.path) &&
            typeof (ctx.body as { phoneNumber?: unknown } | undefined)
              ?.phoneNumber === "string",
          handler: createAuthMiddleware(async (ctx) => {
            const body = ctx.body as { phoneNumber: string };
            const mobile = normalizeIranMobile(body.phoneNumber);
            if (!mobile) {
              throw APIError.from("BAD_REQUEST", {
                code: "INVALID_PHONE_NUMBER",
                message: "Enter a valid mobile number, like 0912 345 6789.",
              });
            }

            if (SENDS_CODE_PATHS.has(ctx.path)) {
              try {
                await assertCanRequestVerificationCode({
                  mobile,
                  ip: getClientIp(ctx.headers ?? ctx.request?.headers),
                });
              } catch (error) {
                if (!(error instanceof VerificationCodeRateLimitError))
                  throw error;
                throw new APIError(
                  "TOO_MANY_REQUESTS",
                  {
                    code: VERIFICATION_CODE_RATE_LIMITED,
                    message: verificationCodeWaitMessage(
                      error.retryAfterSeconds,
                    ),
                    retryAfterSeconds: error.retryAfterSeconds,
                  },
                  { "Retry-After": String(error.retryAfterSeconds) },
                );
              }
            }

            return { context: { body: { ...body, phoneNumber: mobile } } };
          }),
        },
      ],
    },
  } satisfies BetterAuthPlugin;
}

export { mobileIdentity };
