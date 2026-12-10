import type { SmsProvider } from "./types";
import { randomVerificationCode, toReceptor } from "./verification-code";

type FakeSmsProviderOptions = {
  /**
   * Every Verification Code is this when set. `getSmsProvider()` sets it only
   * outside production, so a deployed fake provider has no shared code.
   */
  fixedCode?: string | null;
  /**
   * Hides the mobile number and the Verification Code in log lines. Set in
   * production, where server logs are not a safe place for sign-in codes.
   */
  maskLogs?: boolean;
  /** Where messages go. Defaults to the server console. */
  log?: (line: string) => void;
};

/** `09123456789` → `0912***6789`. */
function maskMobile(mobile: string): string {
  return `${mobile.slice(0, 4)}***${mobile.slice(-4)}`;
}

/** Sends nothing: every message is written to the server log instead. */
function createFakeSmsProvider({
  fixedCode = null,
  maskLogs = false,
  log = (line) => console.info(line),
}: FakeSmsProviderOptions = {}): SmsProvider {
  const to = (mobile: string) => {
    const receptor = toReceptor(mobile);
    return maskLogs ? maskMobile(receptor) : receptor;
  };

  return {
    name: "fake",
    fixedVerificationCode: fixedCode,
    generateVerificationCode: () => fixedCode ?? randomVerificationCode(),
    async sendVerificationCode(mobile, code) {
      log(
        `[sms:fake] to ${to(mobile)}: Verification Code ${maskLogs ? "******" : code}`,
      );
    },
    async sendNotice(mobile, notice, tokens) {
      log(`[sms:fake] to ${to(mobile)}: ${notice} ${JSON.stringify(tokens)}`);
    },
  };
}

/**
 * Throws unless the fake provider may be used: always outside production, and
 * in production only with `SMS_ALLOW_FAKE_IN_PRODUCTION=true`, so a deploy that
 * forgot `SMS_PROVIDER=kavenegar` fails loudly instead of sending nothing.
 */
function assertFakeSmsAllowed({
  production,
  allowInProduction,
}: {
  production: boolean;
  allowInProduction: boolean;
}): void {
  if (production && !allowInProduction) {
    throw new Error(
      "SMS_PROVIDER is `fake` (the default) in production, so no SMS would be sent. " +
        "Set SMS_PROVIDER=kavenegar, or SMS_ALLOW_FAKE_IN_PRODUCTION=true to use the fake provider on purpose.",
    );
  }
}

export { assertFakeSmsAllowed, createFakeSmsProvider, maskMobile };
export type { FakeSmsProviderOptions };
