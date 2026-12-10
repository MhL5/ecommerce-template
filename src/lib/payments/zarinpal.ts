import { type PaymentProvider, PaymentProviderError } from "./types";

type ZarinpalConfig = {
  merchantId: string;
  /** Use sandbox.zarinpal.com (no real money). */
  sandbox?: boolean;
  /** Per request; defaults to 10 seconds. */
  timeoutMs?: number;
  /** For tests. */
  fetch?: typeof fetch;
};

/** Zarinpal's answer: `data` on success, `errors` otherwise (the other is `[]`). */
type ZarinpalResponse = {
  data?: {
    code?: number;
    message?: string;
    authority?: string;
    ref_id?: number | string;
    card_pan?: string;
  };
  errors?: { code?: number; message?: string };
};

/** Paid, and "already verified" (a repeated verify for a paid payment). */
const PAID_CODES = new Set([100, 101]);

/** Zarinpal works in Rial; the shop stores Toman. */
function tomanToRial(amountToman: number) {
  if (!Number.isSafeInteger(amountToman) || amountToman <= 0)
    throw new PaymentProviderError(
      `Invalid payment amount: ${amountToman} Toman`,
    );
  return amountToman * 10;
}

function asObject(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** Zarinpal v4 (`/pg/v4/payment/{request,verify}.json`, `/pg/StartPay/{authority}`). */
function createZarinpalProvider(config: ZarinpalConfig): PaymentProvider {
  const host = config.sandbox
    ? "https://sandbox.zarinpal.com"
    : "https://payment.zarinpal.com";
  const timeoutMs = config.timeoutMs ?? 10_000;
  const fetchImpl = config.fetch ?? fetch;

  async function post(
    endpoint: "request" | "verify",
    body: Record<string, unknown>,
  ): Promise<ZarinpalResponse> {
    let response: Response;
    try {
      response = await fetchImpl(
        `${host}/pg/v4/payment/${endpoint}.json`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ merchant_id: config.merchantId, ...body }),
          signal: AbortSignal.timeout(timeoutMs),
          cache: "no-store",
        },
      );
    } catch (error) {
      const timedOut =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError");
      throw new PaymentProviderError(
        timedOut
          ? `Zarinpal ${endpoint} timed out after ${timeoutMs} ms`
          : `Could not reach Zarinpal (${endpoint}): ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch (error) {
      throw new PaymentProviderError(
        `Zarinpal ${endpoint} answered HTTP ${response.status} without JSON`,
        { cause: error },
      );
    }
    const parsed = asObject(json);
    if (!parsed)
      throw new PaymentProviderError(
        `Zarinpal ${endpoint} answered HTTP ${response.status} with an unexpected body`,
      );
    return {
      data: asObject(parsed["data"]) as ZarinpalResponse["data"],
      errors: asObject(parsed["errors"]) as ZarinpalResponse["errors"],
    };
  }

  /** "code -9: The input params invalid" from whichever half Zarinpal filled. */
  function describe({ data, errors }: ZarinpalResponse) {
    const code = errors?.code ?? data?.code;
    const message = errors?.message ?? data?.message ?? "no message";
    return code === undefined ? message : `code ${code}: ${message}`;
  }

  return {
    name: "zarinpal",

    async createPayment({
      orderId,
      amountToman,
      description,
      callbackUrl,
      mobile,
    }) {
      const answer = await post("request", {
        amount: tomanToRial(amountToman),
        currency: "IRR",
        callback_url: callbackUrl,
        description,
        metadata: { order_id: orderId, ...(mobile ? { mobile } : {}) },
      });
      const authority = answer.data?.authority;
      if (answer.data?.code !== 100 || !authority)
        throw new PaymentProviderError(
          `Zarinpal refused the payment request (${describe(answer)})`,
        );
      return {
        reference: authority,
        redirectUrl: `${host}/pg/StartPay/${encodeURIComponent(authority)}`,
      };
    },

    callbackReference(params) {
      return params.get("Authority") || null;
    },

    async verifyPayment({ reference, amountToman, callbackParams }) {
      // The buyer cancelled or the bank declined; there is nothing to verify.
      if (callbackParams.get("Status") !== "OK")
        return {
          status: "failed",
          failureReason: "Payment was cancelled or declined at the gateway",
          raw: Object.fromEntries(callbackParams),
        };

      const answer = await post("verify", {
        amount: tomanToRial(amountToman),
        authority: reference,
      });
      const code = answer.data?.code;
      if (code !== undefined && PAID_CODES.has(code))
        return {
          status: "paid",
          ...(answer.data?.ref_id !== undefined
            ? { transactionId: String(answer.data.ref_id) }
            : {}),
          ...(answer.data?.card_pan ? { cardPan: answer.data.card_pan } : {}),
          raw: answer,
        };
      if (code === undefined && answer.errors?.code === undefined)
        throw new PaymentProviderError(
          "Zarinpal verify answered without a result code",
        );
      return {
        status: "failed",
        failureReason: `Zarinpal did not verify the payment (${describe(answer)})`,
        raw: answer,
      };
    },
  };
}

export { createZarinpalProvider, tomanToRial, type ZarinpalConfig };
