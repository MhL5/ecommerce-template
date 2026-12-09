import type { SmsProvider } from "./types";
import { randomVerificationCode, toReceptor } from "./verification-code";

type FakeSmsProviderOptions = {
  /**
   * Every Verification Code is this when set. `getSmsProvider()` sets it only
   * outside production, so a deployed fake provider has no shared code.
   */
  fixedCode?: string | null;
  /** Where messages go. Defaults to the server console. */
  log?: (line: string) => void;
};

/** Sends nothing: every message is written to the server log instead. */
function createFakeSmsProvider({
  fixedCode = null,
  log = (line) => console.info(line),
}: FakeSmsProviderOptions = {}): SmsProvider {
  return {
    name: "fake",
    fixedVerificationCode: fixedCode,
    generateVerificationCode: () => fixedCode ?? randomVerificationCode(),
    async sendVerificationCode(mobile, code) {
      log(`[sms:fake] to ${toReceptor(mobile)}: Verification Code ${code}`);
    },
    async sendNotice(mobile, notice, tokens) {
      log(
        `[sms:fake] to ${toReceptor(mobile)}: ${notice} ${JSON.stringify(tokens)}`,
      );
    },
  };
}

export { createFakeSmsProvider };
export type { FakeSmsProviderOptions };
