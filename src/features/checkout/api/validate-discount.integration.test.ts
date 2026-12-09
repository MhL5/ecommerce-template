import { PER_CUSTOMER_LIMIT_ERROR } from "@/features/checkout/server/discounts";
import { placeOrder } from "@/features/checkout/server/place-order";
import {
  addToCart,
  createDiscount,
  createProduct,
  createShippingMethod,
  createUser,
  placeOrderInput,
} from "@/test/integration/factories";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { checkoutRouter } from "./router";

// The signed-in user the procedure sees; `null` for a Guest.
const signedIn = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: async () =>
        signedIn.userId ? { user: { id: signedIn.userId } } : null,
    },
  },
}));

const context = { headers: new Headers(), source: "internal" as const };

function validateDiscount(code: string, email?: string) {
  return call(
    checkoutRouter.validateDiscount,
    { code, subtotal: 20_000, ...(email ? { email } : {}) },
    { context },
  );
}

let variantId: string;

beforeEach(async () => {
  signedIn.userId = null;
  await createShippingMethod();
  ({
    variant: { id: variantId },
  } = await createProduct({ price: 20_000 }));
});

/** One earlier order with `code`, by a Customer or a Guest. */
async function redeem(code: string, userId: string | null, email: string) {
  await addToCart(userId ? { userId } : { guest: true }, variantId);
  await placeOrder(placeOrderInput({ email, discountCode: code }), userId);
}

describe("checkout.validateDiscount", () => {
  it("accepts a code with a per-customer limit not yet reached", async () => {
    const code = await createDiscount({ usageLimitPerCustomer: 1 });
    signedIn.userId = (await createUser()).id;

    await expect(validateDiscount(code.code)).resolves.toMatchObject({
      ok: true,
    });
  });

  it("refuses a signed-in Customer who has used up their share", async () => {
    const code = await createDiscount({ usageLimitPerCustomer: 1 });
    const user = await createUser();
    await redeem(code.code, user.id, user.email);

    signedIn.userId = user.id;
    // The account counts, whatever email is typed.
    await expect(
      validateDiscount(code.code, "new@example.test"),
    ).resolves.toEqual({ ok: false, error: PER_CUSTOMER_LIMIT_ERROR });

    signedIn.userId = (await createUser()).id;
    await expect(validateDiscount(code.code)).resolves.toMatchObject({
      ok: true,
    });
  });

  it("refuses a Guest by the email they entered", async () => {
    const code = await createDiscount({ usageLimitPerCustomer: 1 });
    await redeem(code.code, null, "guest@example.test");

    await expect(
      validateDiscount(code.code, "Guest@Example.test"),
    ).resolves.toEqual({ ok: false, error: PER_CUSTOMER_LIMIT_ERROR });
    await expect(
      validateDiscount(code.code, "other@example.test"),
    ).resolves.toMatchObject({ ok: true });
    // No email yet: left to placeOrder, which always has one.
    await expect(validateDiscount(code.code)).resolves.toMatchObject({
      ok: true,
    });
  });

  it("ignores codes without a per-customer limit", async () => {
    const code = await createDiscount();
    await redeem(code.code, null, "guest@example.test");
    await redeem(code.code, null, "guest@example.test");

    await expect(
      validateDiscount(code.code, "guest@example.test"),
    ).resolves.toMatchObject({ ok: true });
  });
});
