/**
 * Templated notices the shop sends by SMS, with the tokens each one needs.
 * The message text lives with the provider (for Kavenegar, in its panel).
 */
type SmsNoticeTokens = {
  /** An Order was placed and paid. */
  orderConfirmed: { orderNumber: string };
  /** An Order was handed to the delivery company. */
  orderShipped: { orderNumber: string; trackingCode: string };
};

type SmsNotice = keyof SmsNoticeTokens;

type SmsProviderName = "fake" | "kavenegar";

/**
 * Sends SMS through one provider. Get the configured one with
 * `getSmsProvider()` from `@/lib/sms`.
 *
 * Mobile numbers can be in any form `normalizeIranMobile` accepts; anything
 * else is rejected with an `SmsError`.
 */
interface SmsProvider {
  readonly name: SmsProviderName;
  /**
   * The code every Verification Code is when the fake provider runs in
   * development, so sign-in can be tested without reading logs; `null`
   * otherwise. Pass it to Better Auth's `verifyOTP` when set.
   */
  readonly fixedVerificationCode: string | null;
  /** A new Verification Code: the fixed code if there is one, else 6 random digits. */
  generateVerificationCode(): string;
  sendVerificationCode(mobile: string, code: string): Promise<void>;
  sendNotice<N extends SmsNotice>(
    mobile: string,
    notice: N,
    tokens: SmsNoticeTokens[N],
  ): Promise<void>;
}

/** An SMS could not be sent. `status` is the provider's status code, if it gave one. */
class SmsError extends Error {
  override readonly name = "SmsError";
  readonly status: number | undefined;

  constructor(message: string, options?: { status?: number; cause?: unknown }) {
    super(message, { cause: options?.cause });
    this.status = options?.status;
  }
}

export { SmsError };
export type { SmsNotice, SmsNoticeTokens, SmsProvider, SmsProviderName };
