import { GET } from "@/app/api/payments/callback/route";
import * as payments from "@/lib/payments";
import { createZarinpalProvider } from "@/lib/payments/zarinpal";
import { db } from "@/prisma/db";
import {
  addToCart,
  createProduct,
  createShippingMethod,
  placeOrderInput,
} from "@/test/integration/factories";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  callbackRedirectPath,
  handlePaymentCallback,
} from "./payment-callback";
import { placeOrder } from "./place-order";

// Lets the Zarinpal tests place orders through a stubbed Zarinpal.
vi.mock("@/lib/payments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/payments")>();
  return { ...actual, getPaymentProvider: vi.fn(actual.getPaymentProvider) };
});

let variantId: string;

beforeEach(async () => {
  // Back to the env provider (`fake`); mockReset keeps vi.fn's implementation.
  vi.mocked(payments.getPaymentProvider).mockReset();
  await createShippingMethod();
  ({
    variant: { id: variantId },
  } = await createProduct({
    price: 20_000,
    stock: 10,
  }));
});

/** Places a Guest order and returns it with its pending Payment. */
async function placePendingOrder() {
  await addToCart({ guest: true }, variantId, 2);
  const { order } = await placeOrder(placeOrderInput(), null);
  const payment = await db.payment.findFirstOrThrow({
    where: { orderId: order.id },
  });
  return { orderId: order.id, payment };
}

function callback(reference: string, status: "OK" | "NOK") {
  return new URLSearchParams({ Authority: reference, Status: status });
}

async function orderState(orderId: string) {
  return db.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      status: true,
      paymentStatus: true,
      statusEvents: {
        orderBy: { createdAt: "asc" },
        select: { status: true },
      },
      payments: { select: { status: true, transactionId: true } },
    },
  });
}

describe("handlePaymentCallback (fake gateway)", () => {
  it("marks a paid payment and moves the order to Processing", async () => {
    const { orderId, payment } = await placePendingOrder();

    const result = await handlePaymentCallback(
      callback(payment.providerReference!, "OK"),
    );

    expect(result).toEqual({ outcome: "paid", orderId });
    const order = await orderState(orderId);
    expect(order).toMatchObject({
      status: "processing",
      paymentStatus: "paid",
      statusEvents: [{ status: "pending" }, { status: "processing" }],
    });
    expect(order.payments).toEqual([
      { status: "paid", transactionId: expect.any(String) },
    ]);
  });

  it("marks a failed payment and leaves the order Pending Payment", async () => {
    const { orderId, payment } = await placePendingOrder();

    const result = await handlePaymentCallback(
      callback(payment.providerReference!, "NOK"),
    );

    expect(result).toEqual({ outcome: "failed", orderId });
    expect(callbackRedirectPath(result)).toBe(
      `/checkout/payment-failed?order=${orderId}`,
    );
    expect(await orderState(orderId)).toMatchObject({
      status: "pending",
      paymentStatus: "failed",
      statusEvents: [{ status: "pending" }],
      payments: [{ status: "failed" }],
    });
    // Stock stays taken until issue #7 cancels unpaid orders.
    expect(
      (await db.productVariant.findUniqueOrThrow({ where: { id: variantId } }))
        .stock,
    ).toBe(8);
  });

  it("changes nothing on a repeated callback", async () => {
    const { orderId, payment } = await placePendingOrder();
    const params = callback(payment.providerReference!, "OK");
    await handlePaymentCallback(params);
    const before = await orderState(orderId);

    const again = await handlePaymentCallback(params);
    // Even a later "NOK" for the same reference can't undo the payment.
    const late = await handlePaymentCallback(
      callback(payment.providerReference!, "NOK"),
    );

    expect(again).toEqual({ outcome: "paid", orderId });
    expect(late).toEqual({ outcome: "paid", orderId });
    expect(await orderState(orderId)).toEqual(before);
  });

  it("moves the order once when two callbacks arrive together", async () => {
    const { orderId, payment } = await placePendingOrder();
    const params = callback(payment.providerReference!, "OK");

    await Promise.all([
      handlePaymentCallback(params),
      handlePaymentCallback(params),
    ]);

    expect((await orderState(orderId)).statusEvents).toEqual([
      { status: "pending" },
      { status: "processing" },
    ]);
  });

  it("ignores a reference it doesn't know", async () => {
    await placePendingOrder();
    expect(await handlePaymentCallback(callback("fake_nope", "OK"))).toEqual({
      outcome: "unknown",
    });
    expect(await handlePaymentCallback(new URLSearchParams())).toEqual({
      outcome: "unknown",
    });
  });
});

describe("GET /api/payments/callback", () => {
  it("verifies, then redirects to the order", async () => {
    const { orderId, payment } = await placePendingOrder();
    const url = `http://localhost:3000/api/payments/callback?${callback(payment.providerReference!, "OK")}`;

    const first = await GET(new NextRequest(url));
    const repeated = await GET(new NextRequest(url));

    for (const response of [first, repeated]) {
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe(
        `http://localhost:3000/checkout/success?order=${orderId}`,
      );
    }
    expect((await orderState(orderId)).status).toBe("processing");
  });
});

describe("handlePaymentCallback (Zarinpal)", () => {
  /**
   * A stand-in for Zarinpal: `request` hands out an authority, and `verify`
   * answers 100 only for the amount the buyer actually paid (-50 otherwise),
   * like the real gateway.
   */
  function stubZarinpal({ paidRial }: { paidRial?: number } = {}) {
    const requested = new Map<string, number>();
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const body = JSON.parse(String(init!.body)) as {
        amount: number;
        authority?: string;
      };
      if (String(input).endsWith("/request.json")) {
        const authority = `A${String(requested.size + 1).padStart(35, "0")}`;
        requested.set(authority, body.amount);
        return Response.json({
          data: { code: 100, message: "Success", authority },
          errors: [],
        });
      }
      const paid = paidRial ?? requested.get(body.authority!);
      return Response.json(
        paid === body.amount
          ? {
              data: {
                code: 100,
                message: "Paid",
                ref_id: 201,
                card_pan: "502229******5995",
              },
              errors: [],
            }
          : {
              data: [],
              errors: {
                code: -50,
                message:
                  "Session is not valid, amounts values is not the same.",
              },
            },
      );
    });
    const provider = createZarinpalProvider({
      merchantId: "00000000-0000-0000-0000-000000000000",
      fetch: fetchMock,
    });
    vi.mocked(payments.getPaymentProvider).mockReturnValue(provider);
    return { provider, fetchMock };
  }

  it("requests and verifies the stored amount in Rial", async () => {
    const { provider, fetchMock } = stubZarinpal();
    const { orderId, payment } = await placePendingOrder();
    expect(payment).toMatchObject({ provider: "zarinpal", status: "pending" });

    const result = await handlePaymentCallback(
      // A tampered amount in the query string is ignored.
      new URLSearchParams({
        Authority: payment.providerReference!,
        Status: "OK",
        Amount: "1",
      }),
      provider,
    );

    expect(result).toEqual({ outcome: "paid", orderId });
    const verifyBody = JSON.parse(String(fetchMock.mock.calls[1]![1]!.body));
    expect(verifyBody).toMatchObject({
      amount: payment.amount * 10,
      authority: payment.providerReference,
    });
    expect(
      await db.payment.findUniqueOrThrow({ where: { id: payment.id } }),
    ).toMatchObject({
      status: "paid",
      transactionId: "201",
      cardLast4: "5995",
    });
    expect((await orderState(orderId)).status).toBe("processing");
  });

  it("rejects a payment whose amount doesn't match the stored one", async () => {
    // The gateway saw a different amount than the Payment row holds.
    const { provider } = stubZarinpal({ paidRial: 10 });
    const { orderId, payment } = await placePendingOrder();

    const result = await handlePaymentCallback(
      callback(payment.providerReference!, "OK"),
      provider,
    );

    expect(result).toEqual({ outcome: "failed", orderId });
    expect(await orderState(orderId)).toMatchObject({
      status: "pending",
      paymentStatus: "failed",
      statusEvents: [{ status: "pending" }],
      payments: [{ status: "failed", transactionId: null }],
    });
  });

  it("keeps the payment pending when Zarinpal can't be reached", async () => {
    const { provider, fetchMock } = stubZarinpal();
    const { orderId, payment } = await placePendingOrder();
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await handlePaymentCallback(
      callback(payment.providerReference!, "OK"),
      provider,
    );

    expect(result).toEqual({ outcome: "unverified", orderId });
    expect(error).toHaveBeenCalled();
    expect(await orderState(orderId)).toMatchObject({
      status: "pending",
      paymentStatus: "pending",
      payments: [{ status: "pending" }],
    });
    // The buyer can come back and it is verified then.
    expect(
      await handlePaymentCallback(
        callback(payment.providerReference!, "OK"),
        provider,
      ),
    ).toEqual({ outcome: "paid", orderId });
  });
});
