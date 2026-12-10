import { handlePaymentCallback } from "@/features/checkout/server/payment-callback";
import { placeOrder } from "@/features/checkout/server/place-order";
import type { ManualOrderStatus } from "@/features/orders/types";
import { db } from "@/prisma/db";
import {
  addToCart,
  createProduct,
  createShippingMethod,
  createUser,
  placeOrderInput,
} from "@/test/integration/factories";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { adminRouter } from "./router";

// The signed-in Admin the procedures see.
const signedIn = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: async () =>
        signedIn.userId
          ? { user: { id: signedIn.userId, role: "admin" }, session: {} }
          : null,
    },
  },
}));

const context = { headers: new Headers(), source: "internal" as const };

type SetStatusInput = {
  id: string;
  status: ManualOrderStatus;
  trackingCode?: string;
  deliveryCompany?: string;
  note?: string;
};

function setStatus(input: SetStatusInput) {
  return call(adminRouter.orders.setStatus, input, { context });
}

let variantId: string;

beforeEach(async () => {
  signedIn.userId = (await createUser({ role: "admin" })).id;
  await createShippingMethod();
  ({
    variant: { id: variantId },
  } = await createProduct({ price: 20_000, stock: 10 }));
});

/** Places a Guest order for 2 units and pays it through the fake gateway. */
async function placePaidOrder() {
  await addToCart({ guest: true }, variantId, 2);
  const { order } = await placeOrder(placeOrderInput(), null);
  const payment = await db.payment.findFirstOrThrow({
    where: { orderId: order.id },
  });
  await handlePaymentCallback(
    new URLSearchParams({
      Authority: payment.providerReference!,
      Status: "OK",
    }),
  );
  return order.id;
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
      trackingCode: true,
      deliveryCompany: true,
      statusEvents: {
        orderBy: { createdAt: "asc" },
        select: { status: true, note: true, actorId: true },
      },
      payments: {
        select: { status: true, amount: true, refundedAmount: true },
      },
    },
  });
}

describe("admin.orders.setStatus: shipping", () => {
  it("refuses to ship without a Tracking Code", async () => {
    const id = await placePaidOrder();

    await expect(setStatus({ id, status: "shipped" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(
      setStatus({ id, status: "shipped", trackingCode: "   " }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    const order = await orderState(id);
    expect(order.status).toBe("processing");
    expect(order.trackingCode).toBeNull();
  });

  it("stores the Tracking Code on the order and in its status event", async () => {
    const id = await placePaidOrder();

    const result = await setStatus({
      id,
      status: "shipped",
      trackingCode: " RR123456789IR ",
      deliveryCompany: "Post",
    });

    expect(result).toMatchObject({
      status: "shipped",
      trackingCode: "RR123456789IR",
      deliveryCompany: "Post",
    });
    const order = await orderState(id);
    expect(order).toMatchObject({
      status: "shipped",
      trackingCode: "RR123456789IR",
      deliveryCompany: "Post",
    });
    expect(order.statusEvents.at(-1)).toEqual({
      status: "shipped",
      note: "Tracking code RR123456789IR (Post)",
      actorId: signedIn.userId,
    });
  });
});

describe("admin.orders.setStatus: refunds", () => {
  it("refunds a delivered order without restocking", async () => {
    const id = await placePaidOrder();
    await setStatus({ id, status: "shipped", trackingCode: "RR1" });
    await setStatus({ id, status: "delivered" });
    const stockBefore = await stock();

    const result = await setStatus({
      id,
      status: "refunded",
      note: "Bank ref 12345",
    });

    expect(result.status).toBe("refunded");
    expect(result.payment.status).toBe("refunded");
    expect(result.statusHistory.at(-1)).toMatchObject({
      status: "refunded",
      note: "Bank ref 12345",
    });
    expect(await stock()).toBe(stockBefore);
    const order = await orderState(id);
    expect(order).toMatchObject({
      status: "refunded",
      paymentStatus: "refunded",
    });
    expect(order.statusEvents.at(-1)).toEqual({
      status: "refunded",
      note: "Bank ref 12345",
      actorId: signedIn.userId,
    });
    expect(order.payments).toEqual([
      {
        status: "refunded",
        amount: result.totals.total,
        refundedAmount: result.totals.total,
      },
    ]);
  });

  it("refunds a cancelled order without restocking it a second time", async () => {
    const id = await placePaidOrder();
    // Cancelling restocks (its own concern); refunding must not add more.
    await setStatus({ id, status: "cancelled" });
    const stockBefore = await stock();

    const result = await setStatus({ id, status: "refunded" });

    expect(result.status).toBe("refunded");
    expect(await stock()).toBe(stockBefore);
    const order = await orderState(id);
    expect(order.statusEvents.at(-1)).toMatchObject({
      status: "refunded",
      note: null,
    });
    expect(order.payments).toEqual([
      {
        status: "refunded",
        amount: result.totals.total,
        refundedAmount: result.totals.total,
      },
    ]);
  });

  it("refuses to refund a processing or shipped order", async () => {
    const id = await placePaidOrder();

    await expect(setStatus({ id, status: "refunded" })).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await setStatus({ id, status: "shipped", trackingCode: "RR1" });
    await expect(setStatus({ id, status: "refunded" })).rejects.toMatchObject({
      code: "CONFLICT",
    });

    const order = await orderState(id);
    expect(order.status).toBe("shipped");
    expect(order.payments[0]?.status).toBe("paid");
  });

  it("refuses to refund twice", async () => {
    const id = await placePaidOrder();
    await setStatus({ id, status: "cancelled" });
    await setStatus({ id, status: "refunded" });

    await expect(setStatus({ id, status: "refunded" })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("refuses to refund an order that was never paid", async () => {
    await addToCart({ guest: true }, variantId, 1);
    const { order } = await placeOrder(placeOrderInput(), null);
    // As if it was cancelled for non-payment.
    await db.order.update({
      where: { id: order.id },
      data: { status: "cancelled", paymentStatus: "failed" },
    });

    await expect(
      setStatus({ id: order.id, status: "refunded" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await orderState(order.id)).status).toBe("cancelled");
  });
});
