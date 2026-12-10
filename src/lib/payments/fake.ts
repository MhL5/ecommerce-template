import type { PaymentProvider } from "./types";

/** Path of the in-app page that stands in for a gateway. */
const FAKE_GATEWAY_PATH = "/checkout/fake-gateway";

/**
 * A gateway for development: it "redirects" to an in-app page with Pay and
 * Fail buttons, which come back to the callback URL with the same query
 * parameters Zarinpal uses (`Authority`, `Status=OK|NOK`).
 */
const fakePaymentProvider: PaymentProvider = {
  name: "fake",

  async createPayment({ callbackUrl }) {
    const reference = `fake_${crypto.randomUUID()}`;
    const params = new URLSearchParams({ ref: reference, callback: callbackUrl });
    return { reference, redirectUrl: `${FAKE_GATEWAY_PATH}?${params}` };
  },

  callbackReference(params) {
    return params.get("Authority") || null;
  },

  async verifyPayment({ reference, callbackParams }) {
    const raw = Object.fromEntries(callbackParams);
    if (callbackParams.get("Status") !== "OK")
      return {
        status: "failed",
        failureReason: "Payment was cancelled at the gateway",
        raw,
      };
    return {
      status: "paid",
      transactionId: reference.replace(/\D/g, "").slice(0, 10) || "0",
      cardPan: "603799******0000",
      raw,
    };
  },
};

/**
 * Where the fake gateway's buttons send the buyer: the callback's path and
 * query on this site (never another origin), plus the gateway's parameters.
 */
function fakeGatewayReturnPath(
  callbackUrl: string,
  reference: string,
  status: "OK" | "NOK",
) {
  const target = new URL(callbackUrl, "http://localhost");
  target.searchParams.set("Authority", reference);
  target.searchParams.set("Status", status);
  return `${target.pathname}${target.search}`;
}

export { FAKE_GATEWAY_PATH, fakeGatewayReturnPath, fakePaymentProvider };
