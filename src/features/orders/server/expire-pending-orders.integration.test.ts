import { GET, POST } from "@/app/api/cron/expire-orders/route";
import { handlePaymentCallback } from "@/features/checkout/server/payment-callback";
import { placeOrder } from "@/features/checkout/server/place-order";
import { db } from "@/prisma/db";
import {
  addToCart,
  createDiscount,
  createProduct,
  createShippingMethod,
  placeOrderInput,
} from "@/test/integration/factories";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import { expirePendingOrders } from "./status";

let variantId: string;

beforeEach(async () => {
  await createShippingMethod();
  ({
    variant: { id: variantId },
  } = await createProduct({ stock: 10 }));
});

const MINUTE = 60_000;

/** Places a Guest order for `quantity` units. */
async function placeGuestOrder(
  quantity = 2,
  overrides: Parameters<typeof placeOrderInput>[0] = {},
) {
  await addToCart({ guest: true }, variantId, quantity);
  const { order } = await placeOrder(placeOrderInput(overrides), null);
  return order.id;
}

/**
 * Moves an order's placement `minutesAgo` into the past. (Placing an order
 * sweeps expired ones, so place every order a test needs first.)
 */
async function backdate(orderId: string, minutesAgo: number) {
  await db.order.update({
    where: { id: orderId },
    data: { createdAt: new Date(Date.now() - minutesAgo * MINUTE) },
  });
}

async function placeOrderAgo(minutesAgo: number) {
  const orderId = await placeGuestOrder();
  await backdate(orderId, minutesAgo);
  return orderId;
}

async function stock() {
  return (
    await db.productVariant.findUniqueOrThrow({ where: { id: variantId } })
  ).stock;
}

async function orderState(orderId: string) {
  return db.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      status: true,
      paymentStatus: true,
      cancelledAt: true,
      statusEvents: {
        orderBy: { createdAt: "asc" },
        select: { status: true, note: true },
      },
      payments: { select: { status: true, failureReason: true } },
    },
  });
}

describe("expirePendingOrders", () => {
  it("cancels only Pending Payment orders older than 30 minutes", async () => {
    const expired = await placeGuestOrder();
    const fresh = await placeGuestOrder();
    const paid = await placeGuestOrder();
    await backdate(expired, 31);
    await backdate(fresh, 29);
    await backdate(paid, 45);
    const payment = await db.payment.findFirstOrThrow({
      where: { orderId: paid },
    });
    await handlePaymentCallback(
      new URLSearchParams({
        Authority: payment.providerReference!,
        Status: "OK",
      }),
      undefined,
      // Paid in time, 44 minutes ago.
      () => new Date(Date.now() - 44 * MINUTE),
    );
    expect(await stock()).toBe(4);

    expect(await expirePendingOrders()).toEqual({ cancelled: [expired] });

    expect(await orderState(expired)).toMatchObject({
      status: "cancelled",
      paymentStatus: "failed",
      cancelledAt: expect.any(Date),
      statusEvents: [
        { status: "pending", note: "Order placed" },
        { status: "cancelled", note: "Payment not received within 30 minutes" },
      ],
      payments: [
        {
          status: "failed",
          failureReason: "Payment not received within 30 minutes",
        },
      ],
    });
    expect((await orderState(fresh)).status).toBe("pending");
    expect((await orderState(paid)).status).toBe("processing");
    expect(await stock()).toBe(6);
  });

  it("restocks once when run twice", async () => {
    const orderId = await placeOrderAgo(31);

    await expirePendingOrders();
    expect(await expirePendingOrders()).toEqual({ cancelled: [] });

    expect(await stock()).toBe(10);
    expect((await orderState(orderId)).statusEvents).toHaveLength(2);
  });

  it("restocks once when two sweeps run at the same time", async () => {
    const orderIds = [
      await placeGuestOrder(1),
      await placeGuestOrder(2),
      await placeGuestOrder(3),
    ];
    for (const orderId of orderIds) await backdate(orderId, 31);
    expect(await stock()).toBe(4);

    const runs = await Promise.all([
      expirePendingOrders(),
      expirePendingOrders(),
      expirePendingOrders(),
    ]);

    expect(runs.flatMap((run) => run.cancelled).sort()).toEqual(
      [...orderIds].sort(),
    );
    expect(await stock()).toBe(10);
    expect(
      await db.orderStatusEvent.count({ where: { status: "cancelled" } }),
    ).toBe(3);
  });

  it("frees the discount redemption", async () => {
    const discount = await createDiscount({ usageLimit: 1 });
    await backdate(
      await placeGuestOrder(1, { discountCode: discount.code }),
      31,
    );
    expect(
      (await db.discount.findUniqueOrThrow({ where: { id: discount.id } }))
        .usedCount,
    ).toBe(1);

    await expirePendingOrders();

    expect(
      (await db.discount.findUniqueOrThrow({ where: { id: discount.id } }))
        .usedCount,
    ).toBe(0);
    expect(await db.discountRedemption.count()).toBe(0);
  });

  it("measures the deadline from `now`", async () => {
    const orderId = await placeGuestOrder();

    expect(
      await expirePendingOrders(new Date(Date.now() + 29 * MINUTE)),
    ).toEqual({ cancelled: [] });
    expect(
      await expirePendingOrders(new Date(Date.now() + 31 * MINUTE)),
    ).toEqual({ cancelled: [orderId] });
  });
});

describe("/api/cron/expire-orders", () => {
  const url = "http://localhost:3000/api/cron/expire-orders";
  const request = (authorization?: string, method = "GET") =>
    new NextRequest(url, {
      method,
      headers: authorization ? { authorization } : {},
    });

  it("refuses a request without the CRON_SECRET bearer token", async () => {
    const orderId = await placeOrderAgo(31);

    for (const response of [
      await GET(request()),
      await GET(request("Bearer wrong-secret")),
      await GET(request(process.env["CRON_SECRET"])),
      await POST(request(undefined, "POST")),
    ]) {
      expect(response.status).toBe(401);
    }
    expect((await orderState(orderId)).status).toBe("pending");
  });

  it("cancels expired orders when called with the secret", async () => {
    const orderId = await placeOrderAgo(31);
    const authorization = `Bearer ${process.env["CRON_SECRET"]}`;

    const response = await GET(request(authorization));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ cancelled: 1 });
    expect((await orderState(orderId)).status).toBe("cancelled");
    expect(await stock()).toBe(10);

    const again = await POST(request(authorization, "POST"));
    expect(await again.json()).toEqual({ cancelled: 0 });
  });
});
