// @vitest-environment node
import { describe, expect, it } from "vitest";

import { fakeGatewayReturnPath, fakePaymentProvider } from "./fake";

const callbackUrl = "http://localhost:3000/api/payments/callback";

describe("fakePaymentProvider", () => {
  it("redirects to the in-app gateway page with the reference and callback", async () => {
    const created = await fakePaymentProvider.createPayment({
      orderId: "order-1",
      amountToman: 125_000,
      description: "Order NS-ABC123",
      callbackUrl,
    });

    expect(created.reference).toMatch(/^fake_/);
    const url = new URL(created.redirectUrl, "http://localhost:3000");
    expect(url.pathname).toBe("/checkout/fake-gateway");
    expect(url.searchParams.get("ref")).toBe(created.reference);
    expect(url.searchParams.get("callback")).toBe(callbackUrl);
  });

  it("gives each payment its own reference", async () => {
    const input = {
      orderId: "order-1",
      amountToman: 1,
      description: "",
      callbackUrl,
    };
    const first = await fakePaymentProvider.createPayment(input);
    const second = await fakePaymentProvider.createPayment(input);
    expect(first.reference).not.toBe(second.reference);
  });

  it("reports paid for Status=OK and failed otherwise", async () => {
    const verify = (status: string) =>
      fakePaymentProvider.verifyPayment({
        reference: "fake_1",
        amountToman: 125_000,
        callbackParams: new URLSearchParams({
          Authority: "fake_1",
          Status: status,
        }),
      });

    expect((await verify("OK")).status).toBe("paid");
    expect((await verify("NOK")).status).toBe("failed");
  });

  it("reads the reference from Authority, like Zarinpal", () => {
    expect(
      fakePaymentProvider.callbackReference(
        new URLSearchParams({ Authority: "fake_1" }),
      ),
    ).toBe("fake_1");
    expect(
      fakePaymentProvider.callbackReference(new URLSearchParams()),
    ).toBeNull();
  });
});

describe("fakeGatewayReturnPath", () => {
  it("adds the gateway's parameters to the callback path", () => {
    expect(fakeGatewayReturnPath(callbackUrl, "fake_1", "OK")).toBe(
      "/api/payments/callback?Authority=fake_1&Status=OK",
    );
  });

  it("never leaves this site", () => {
    expect(
      fakeGatewayReturnPath("https://evil.test/steal", "fake_1", "NOK"),
    ).toBe("/steal?Authority=fake_1&Status=NOK");
  });
});
