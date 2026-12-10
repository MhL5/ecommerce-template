import { lookupDiscount } from "@/features/checkout/utils/discounts";
import { changeOrderStatus } from "@/features/orders/server/status";
import { db } from "@/prisma/db";
import {
  addToCart,
  createDiscount,
  createProduct,
  createShippingMethod,
  createUser,
  placeOrderInput,
} from "@/test/integration/factories";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as discounts from "./discounts";
import { handlePaymentCallback } from "./payment-callback";
import {
  CheckoutError,
  ORDER_TOO_LARGE_ERROR,
  placeOrder,
} from "./place-order";

// Lets one test skip the check made before the transaction, to prove the
// check inside it on its own.
vi.mock("./discounts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./discounts")>();
  return { ...actual, checkDiscount: vi.fn(actual.checkDiscount) };
});

let productId: string;
let variantId: string;

beforeEach(async () => {
  await createShippingMethod();
  const { product, variant } = await createProduct({
    price: 20_000,
    stock: 10,
  });
  productId = product.id;
  variantId = variant.id;
});

/** Fills the cart (a Customer's, or a fresh Guest cart) and checks out. */
async function checkout(
  userId: string | null,
  overrides: Parameters<typeof placeOrderInput>[0] = {},
) {
  await addToCart(userId ? { userId } : { guest: true }, variantId);
  return (await placeOrder(placeOrderInput(overrides), userId)).order;
}

/** Pays an order through the payment callback, as the fake gateway does. */
async function pay(orderId: string) {
  const payment = await db.payment.findFirstOrThrow({ where: { orderId } });
  await handlePaymentCallback(
    new URLSearchParams({
      Authority: payment.providerReference!,
      Status: "OK",
    }),
  );
}

async function stock() {
  return (
    await db.productVariant.findUniqueOrThrow({ where: { id: variantId } })
  ).stock;
}

describe("placeOrder", () => {
  it("refuses an order too large for the money columns, taking no stock", async () => {
    const { variant } = await createProduct({
      price: 1_000_000_000,
      stock: 10,
    });
    await addToCart({ guest: true }, variant.id, 3);

    await expect(placeOrder(placeOrderInput(), null)).rejects.toThrow(
      ORDER_TOO_LARGE_ERROR,
    );
    expect(await db.order.count()).toBe(0);
    expect(
      (await db.productVariant.findUniqueOrThrow({ where: { id: variant.id } }))
        .stock,
    ).toBe(10);
  });

  it("turns the cart into an order, takes stock and empties the cart", async () => {
    const user = await createUser();
    await addToCart({ userId: user.id }, variantId, 2);

    const { order, redirectUrl } = await placeOrder(
      placeOrderInput({ email: user.email }),
      user.id,
    );

    const row = await db.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { items: true, payments: true },
    });
    expect(row).toMatchObject({
      userId: user.id,
      status: "pending",
      paymentStatus: "pending",
      subtotal: 40_000,
    });
    expect(row.items).toEqual([
      expect.objectContaining({ productId, quantity: 2, unitPrice: 20_000 }),
    ]);
    // One pending Payment for the gateway the shopper is sent to.
    expect(row.payments).toEqual([
      expect.objectContaining({
        provider: "fake",
        status: "pending",
        amount: row.total,
      }),
    ]);
    expect(redirectUrl).toContain(row.payments[0]!.providerReference);
    expect(await stock()).toBe(8);
    expect(await db.cartItem.count()).toBe(0);
  });

  describe("per-customer discount limit", () => {
    it("stops a signed-in Customer once they reach it", async () => {
      const user = await createUser();
      const code = await createDiscount({ usageLimitPerCustomer: 1 });

      await checkout(user.id, { discountCode: code.code });
      await expect(
        checkout(user.id, { discountCode: code.code }),
      ).rejects.toThrow(
        new CheckoutError(discounts.PER_CUSTOMER_LIMIT_ERROR, "discountCode"),
      );

      // Other Customers can still use it.
      await checkout((await createUser()).id, { discountCode: code.code });
      expect(await db.discountRedemption.count()).toBe(2);
    });

    it("counts a Guest by the email on their orders, ignoring case", async () => {
      const code = await createDiscount({ usageLimitPerCustomer: 2 });
      const email = "guest@example.test";

      await checkout(null, { email, discountCode: code.code });
      await checkout(null, { email, discountCode: code.code });
      await expect(
        checkout(null, {
          email: "GUEST@example.test",
          discountCode: code.code,
        }),
      ).rejects.toThrow(discounts.PER_CUSTOMER_LIMIT_ERROR);

      await checkout(null, {
        email: "someone-else@example.test",
        discountCode: code.code,
      });
    });

    it("leaves the order unplaced when it is refused", async () => {
      const user = await createUser();
      const code = await createDiscount({ usageLimitPerCustomer: 1 });
      await checkout(user.id, { discountCode: code.code });
      const before = await stock();

      await expect(
        checkout(user.id, { discountCode: code.code }),
      ).rejects.toThrow(CheckoutError);

      expect(await stock()).toBe(before);
      expect(await db.order.count()).toBe(1);
      expect(
        (await db.discount.findUniqueOrThrow({ where: { id: code.id } }))
          .usedCount,
      ).toBe(1);
    });

    it("frees a redemption when its order is cancelled", async () => {
      const user = await createUser();
      const code = await createDiscount({ usageLimitPerCustomer: 1 });
      const first = await checkout(user.id, { discountCode: code.code });
      await pay(first.id);

      await changeOrderStatus(first.id, "cancelled", null);

      await checkout(user.id, { discountCode: code.code });
      expect(await db.discountRedemption.count()).toBe(1);
    });

    it("is checked again inside the transaction", async () => {
      const user = await createUser();
      const code = await createDiscount({ usageLimitPerCustomer: 1 });
      await checkout(user.id, { discountCode: code.code });

      // As if another order had redeemed the code after this one was checked.
      vi.mocked(discounts.checkDiscount).mockImplementationOnce(
        async (raw, subtotal, found) => lookupDiscount(raw, subtotal, found),
      );
      const before = await stock();

      await expect(
        checkout(user.id, { discountCode: code.code }),
      ).rejects.toThrow(discounts.PER_CUSTOMER_LIMIT_ERROR);
      expect(await stock()).toBe(before);
      expect(await db.order.count()).toBe(1);
    });

    it("lets only one of two simultaneous orders through", async () => {
      const user = await createUser();
      const code = await createDiscount({ usageLimitPerCustomer: 1 });
      await addToCart({ userId: user.id }, variantId);
      const input = placeOrderInput({
        email: user.email,
        discountCode: code.code,
      });

      const results = await Promise.allSettled([
        placeOrder(input, user.id),
        placeOrder(input, user.id),
      ]);

      expect(results.map((result) => result.status).sort()).toEqual([
        "fulfilled",
        "rejected",
      ]);
      expect(await db.discountRedemption.count()).toBe(1);
    });
  });
});
