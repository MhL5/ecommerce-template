// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { PaymentProviderError } from "./types";
import { createZarinpalProvider, tomanToRial } from "./zarinpal";

const MERCHANT_ID = "00000000-0000-0000-0000-000000000000";
const AUTHORITY = "A0000000000000000000000000000wwOGYpd";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function providerAnswering(...responses: (Response | Error)[]) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) {
    if (response instanceof Error) fetchMock.mockRejectedValueOnce(response);
    else fetchMock.mockResolvedValueOnce(response);
  }
  const provider = createZarinpalProvider({
    merchantId: MERCHANT_ID,
    fetch: fetchMock,
  });
  const sentBody = (call = 0) =>
    JSON.parse(String(fetchMock.mock.calls[call]![1]!.body)) as Record<
      string,
      unknown
    >;
  return { provider, fetchMock, sentBody };
}

const paymentInput = {
  orderId: "order-1",
  amountToman: 125_000,
  description: "Order NS-ABC123",
  callbackUrl: "https://shop.test/api/payments/callback",
};

const okCallback = new URLSearchParams({ Authority: AUTHORITY, Status: "OK" });

describe("tomanToRial", () => {
  it("multiplies by ten", () => {
    expect(tomanToRial(125_000)).toBe(1_250_000);
  });

  it.each([0, -5, 1.5, Number.NaN])("rejects %s", (amount) => {
    expect(() => tomanToRial(amount)).toThrow(PaymentProviderError);
  });
});

describe("createPayment", () => {
  it("requests the amount in Rial and redirects to StartPay", async () => {
    const { provider, fetchMock, sentBody } = providerAnswering(
      jsonResponse({
        data: { code: 100, message: "Success", authority: AUTHORITY },
        errors: [],
      }),
    );

    const created = await provider.createPayment({
      ...paymentInput,
      mobile: "09123456789",
    });

    expect(created).toEqual({
      reference: AUTHORITY,
      redirectUrl: `https://payment.zarinpal.com/pg/StartPay/${AUTHORITY}`,
    });
    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://payment.zarinpal.com/pg/v4/payment/request.json",
    );
    expect(fetchMock.mock.calls[0]![1]!.method).toBe("POST");
    expect(sentBody()).toEqual({
      merchant_id: MERCHANT_ID,
      amount: 1_250_000,
      currency: "IRR",
      callback_url: paymentInput.callbackUrl,
      description: paymentInput.description,
      metadata: { order_id: "order-1", mobile: "09123456789" },
    });
  });

  it("uses the sandbox host when asked", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        jsonResponse({ data: { code: 100, authority: AUTHORITY }, errors: [] }),
      );
    const provider = createZarinpalProvider({
      merchantId: MERCHANT_ID,
      sandbox: true,
      fetch: fetchMock,
    });

    const created = await provider.createPayment(paymentInput);

    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://sandbox.zarinpal.com/pg/v4/payment/request.json",
    );
    expect(created.redirectUrl).toBe(
      `https://sandbox.zarinpal.com/pg/StartPay/${AUTHORITY}`,
    );
  });

  it("throws with Zarinpal's error code and message", async () => {
    const { provider } = providerAnswering(
      jsonResponse(
        { data: [], errors: { code: -9, message: "The input params invalid" } },
        400,
      ),
    );

    await expect(provider.createPayment(paymentInput)).rejects.toThrow(
      "Zarinpal refused the payment request (code -9: The input params invalid)",
    );
  });

  it("throws a PaymentProviderError when Zarinpal can't be reached", async () => {
    const { provider } = providerAnswering(new TypeError("fetch failed"));

    await expect(provider.createPayment(paymentInput)).rejects.toThrow(
      new PaymentProviderError("Could not reach Zarinpal (request): fetch failed"),
    );
  });

  it("names a timeout", async () => {
    const { provider } = providerAnswering(
      new DOMException("The operation timed out.", "TimeoutError"),
    );

    await expect(provider.createPayment(paymentInput)).rejects.toThrow(
      "Zarinpal request timed out after 10000 ms",
    );
  });

  it("throws when the answer isn't JSON", async () => {
    const { provider } = providerAnswering(
      new Response("<html>502 Bad Gateway</html>", { status: 502 }),
    );

    await expect(provider.createPayment(paymentInput)).rejects.toThrow(
      "Zarinpal request answered HTTP 502 without JSON",
    );
  });
});

describe("callbackReference", () => {
  it("reads the Authority parameter", () => {
    const { provider } = providerAnswering();
    expect(provider.callbackReference(okCallback)).toBe(AUTHORITY);
    expect(provider.callbackReference(new URLSearchParams())).toBeNull();
  });
});

describe("verifyPayment", () => {
  it("verifies the stored amount in Rial and reports paid for code 100", async () => {
    const { provider, fetchMock, sentBody } = providerAnswering(
      jsonResponse({
        data: {
          code: 100,
          message: "Verified",
          card_pan: "502229******5995",
          ref_id: 201,
        },
        errors: [],
      }),
    );

    const result = await provider.verifyPayment({
      reference: AUTHORITY,
      amountToman: 125_000,
      callbackParams: okCallback,
    });

    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://payment.zarinpal.com/pg/v4/payment/verify.json",
    );
    expect(sentBody()).toEqual({
      merchant_id: MERCHANT_ID,
      amount: 1_250_000,
      authority: AUTHORITY,
    });
    expect(result).toMatchObject({
      status: "paid",
      transactionId: "201",
      cardPan: "502229******5995",
    });
  });

  it("treats code 101 (already verified) as paid", async () => {
    const { provider } = providerAnswering(
      jsonResponse({
        data: { code: 101, message: "Verified", ref_id: 201 },
        errors: [],
      }),
    );

    const result = await provider.verifyPayment({
      reference: AUTHORITY,
      amountToman: 125_000,
      callbackParams: okCallback,
    });

    expect(result).toMatchObject({ status: "paid", transactionId: "201" });
  });

  it("reports failed without calling Zarinpal when Status is NOK", async () => {
    const { provider, fetchMock } = providerAnswering();

    const result = await provider.verifyPayment({
      reference: AUTHORITY,
      amountToman: 125_000,
      callbackParams: new URLSearchParams({
        Authority: AUTHORITY,
        Status: "NOK",
      }),
    });

    expect(result.status).toBe("failed");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports failed with Zarinpal's reason for an error code", async () => {
    const { provider } = providerAnswering(
      jsonResponse(
        {
          data: [],
          errors: { code: -51, message: "Session is not valid" },
        },
        400,
      ),
    );

    const result = await provider.verifyPayment({
      reference: AUTHORITY,
      amountToman: 125_000,
      callbackParams: okCallback,
    });

    expect(result).toMatchObject({
      status: "failed",
      failureReason:
        "Zarinpal did not verify the payment (code -51: Session is not valid)",
    });
  });

  it("throws (so the caller can retry) when verify can't be reached", async () => {
    const { provider } = providerAnswering(new TypeError("fetch failed"));

    await expect(
      provider.verifyPayment({
        reference: AUTHORITY,
        amountToman: 125_000,
        callbackParams: okCallback,
      }),
    ).rejects.toBeInstanceOf(PaymentProviderError);
  });

  it("throws when the answer has no result code", async () => {
    const { provider } = providerAnswering(
      jsonResponse({ data: [], errors: [] }),
    );

    await expect(
      provider.verifyPayment({
        reference: AUTHORITY,
        amountToman: 125_000,
        callbackParams: okCallback,
      }),
    ).rejects.toThrow("Zarinpal verify answered without a result code");
  });
});
