/**
 * A payment gateway behind one small interface. Every provider follows the
 * redirect flow Iranian gateways use: request a payment, send the buyer to the
 * gateway, take them back on the callback URL, then verify server-side.
 *
 * Amounts are always integer Toman here; an adapter converts to its gateway's
 * unit (Zarinpal: Rial) itself.
 */
type PaymentProviderName = "fake" | "zarinpal";

type CreatePaymentInput = {
  orderId: string;
  amountToman: number;
  /** Shown on the gateway page, e.g. "Order NS-4F7K2Q". */
  description: string;
  /** Absolute URL the gateway sends the buyer back to. */
  callbackUrl: string;
  /** `09XXXXXXXXX`; some gateways prefill or remember the buyer's cards by it. */
  mobile?: string;
};

type CreatedPayment = {
  /** Where to send the buyer to pay. */
  redirectUrl: string;
  /** The gateway's id for this payment (Zarinpal: `authority`). */
  reference: string;
};

type VerifyPaymentInput = {
  reference: string;
  /** The amount stored on the Payment row, not anything from the callback. */
  amountToman: number;
  /** Query string the gateway added to the callback URL. */
  callbackParams: URLSearchParams;
};

type VerifiedPayment =
  | {
      status: "paid";
      /** Bank / gateway reference shown to the buyer (Zarinpal `ref_id`). */
      transactionId?: string;
      /** Masked card number, e.g. `502229******5995`. */
      cardPan?: string;
      raw: unknown;
    }
  | { status: "failed"; failureReason: string; raw: unknown };

type PaymentProvider = {
  readonly name: PaymentProviderName;
  createPayment(input: CreatePaymentInput): Promise<CreatedPayment>;
  /** The payment reference in a callback's query string, if there is one. */
  callbackReference(params: URLSearchParams): string | null;
  /**
   * Confirms the payment with the gateway. Resolves `failed` when the gateway
   * says it wasn't paid; throws `PaymentProviderError` when it can't tell
   * (timeout, network, unreadable answer), so the caller can try again.
   */
  verifyPayment(input: VerifyPaymentInput): Promise<VerifiedPayment>;
};

/** The gateway couldn't be reached or gave an answer we can't use. */
class PaymentProviderError extends Error {
  override name = "PaymentProviderError";
}

export {
  PaymentProviderError,
  type CreatedPayment,
  type CreatePaymentInput,
  type PaymentProvider,
  type PaymentProviderName,
  type VerifiedPayment,
  type VerifyPaymentInput,
};
