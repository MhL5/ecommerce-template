import { serverEnv } from "@/env/serverEnv";
import "server-only";

import { createFakeSmsProvider } from "./fake-provider";
import { createKavenegarSmsProvider } from "./kavenegar-provider";
import type { SmsProvider } from "./types";

let provider: SmsProvider | undefined;

function createSmsProviderFromEnv(): SmsProvider {
  if (serverEnv.SMS_PROVIDER === "fake") {
    return createFakeSmsProvider({
      // A shared code in production would let anyone sign in as anyone.
      fixedCode:
        process.env.NODE_ENV === "production" ? null : serverEnv.SMS_FAKE_CODE,
    });
  }

  const config = {
    KAVENEGAR_API_KEY: serverEnv.KAVENEGAR_API_KEY,
    KAVENEGAR_TEMPLATE_VERIFICATION_CODE:
      serverEnv.KAVENEGAR_TEMPLATE_VERIFICATION_CODE,
    KAVENEGAR_TEMPLATE_ORDER_CONFIRMED:
      serverEnv.KAVENEGAR_TEMPLATE_ORDER_CONFIRMED,
    KAVENEGAR_TEMPLATE_ORDER_SHIPPED:
      serverEnv.KAVENEGAR_TEMPLATE_ORDER_SHIPPED,
  };
  const missing = Object.entries(config)
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length > 0) {
    throw new Error(
      `SMS_PROVIDER=kavenegar needs these env vars: ${missing.join(", ")}`,
    );
  }

  return createKavenegarSmsProvider({
    apiKey: config.KAVENEGAR_API_KEY!,
    templates: {
      verificationCode: config.KAVENEGAR_TEMPLATE_VERIFICATION_CODE!,
      orderConfirmed: config.KAVENEGAR_TEMPLATE_ORDER_CONFIRMED!,
      orderShipped: config.KAVENEGAR_TEMPLATE_ORDER_SHIPPED!,
    },
  });
}

/**
 * The SMS provider chosen by `SMS_PROVIDER` (`fake` by default), created on
 * first use. Better Auth's `phoneNumber` plugin can use it as:
 *
 * ```ts
 * sendOTP: ({ phoneNumber, code }) =>
 *   getSmsProvider().sendVerificationCode(phoneNumber, code),
 * ```
 */
function getSmsProvider(): SmsProvider {
  provider ??= createSmsProviderFromEnv();
  return provider;
}

/** A new Verification Code from the configured provider. */
function generateVerificationCode(): string {
  return getSmsProvider().generateVerificationCode();
}

/**
 * The code every Verification Code is while the fake provider runs outside
 * production (`SMS_FAKE_CODE`), else `null`. Reads env only and never creates
 * a provider, so it is safe at module load (e.g. during `next build`, where
 * the production guard in `getSmsProvider()` would throw).
 */
function getFixedVerificationCode(): string | null {
  return serverEnv.SMS_PROVIDER === "fake" &&
    process.env.NODE_ENV !== "production"
    ? serverEnv.SMS_FAKE_CODE
    : null;
}

export { generateVerificationCode, getFixedVerificationCode, getSmsProvider };
export {
  assertCanRequestVerificationCode,
  VerificationCodeRateLimitError,
} from "./rate-limit";
export { SmsError } from "./types";
export type { SmsNotice, SmsNoticeTokens, SmsProvider } from "./types";
