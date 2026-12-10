import { serverEnv } from "@/env/serverEnv";
import "server-only";

import { fakePaymentProvider } from "./fake";
import type { PaymentProvider } from "./types";
import { createZarinpalProvider } from "./zarinpal";

/** Route handler every gateway sends the buyer back to. */
const PAYMENT_CALLBACK_PATH = "/api/payments/callback";

/** The gateway this deployment uses, from `PAYMENT_PROVIDER` (default `fake`). */
function getPaymentProvider(): PaymentProvider {
  if (serverEnv.PAYMENT_PROVIDER === "zarinpal") {
    if (!serverEnv.ZARINPAL_MERCHANT_ID)
      throw new Error(
        "ZARINPAL_MERCHANT_ID must be set when PAYMENT_PROVIDER=zarinpal",
      );
    return createZarinpalProvider({
      merchantId: serverEnv.ZARINPAL_MERCHANT_ID,
      sandbox: serverEnv.ZARINPAL_SANDBOX,
    });
  }
  return fakePaymentProvider;
}

/** Whether the in-app test gateway may be used. */
function isFakePaymentProvider() {
  return serverEnv.PAYMENT_PROVIDER === "fake";
}

export { getPaymentProvider, isFakePaymentProvider, PAYMENT_CALLBACK_PATH };
export { PaymentProviderError, type PaymentProvider } from "./types";
