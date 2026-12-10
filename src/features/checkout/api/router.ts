import {
  checkDiscount,
  findDiscountCode,
} from "@/features/checkout/server/discounts";
import { payOrder } from "@/features/checkout/server/pay-order";
import {
  CheckoutError,
  placeOrder,
} from "@/features/checkout/server/place-order";
import { getShippingMethods } from "@/features/checkout/server/shipping";
import { placeOrderSchema } from "@/features/checkout/utils/schema";
import { publicProcedure } from "@/lib/orpc/base";
import { createRateLimit } from "@/lib/orpc/middleware/rateLimit";
import { openapi } from "@orpc/openapi";
import { z } from "zod";

const codeGuessLimit = createRateLimit({
  name: "discount-code",
  maxRequests: 20,
  window: 60_000,
});

const checkoutRouter = {
  shippingMethods: publicProcedure
    .meta(openapi({ method: "GET", path: "/checkout/shipping-methods" }))
    .handler(() => getShippingMethods()),

  /**
   * Checks a promo code against a subtotal (Toman) and the shopper's own
   * redemptions (the account, or `email` for a Guest). Never throws for a bad
   * code: `{ ok: false, error }` is shown under the field.
   */
  validateDiscount: publicProcedure
    .use(codeGuessLimit)
    .meta(openapi({ method: "POST", path: "/checkout/discount" }))
    .input(
      z.object({
        code: z.string().max(40),
        subtotal: z.number().int().nonnegative(),
        email: z.string().trim().max(254).optional(),
      }),
    )
    .handler(async ({ input, context }) =>
      checkDiscount(
        input.code,
        input.subtotal,
        await findDiscountCode(input.code),
        {
          userId: context.session?.user.id ?? null,
          email: input.email || null,
        },
      ),
    ),

  /**
   * Places a Pending Payment order from the shopper's cart (guest or signed
   * in) and returns `{ order, redirectUrl }`: send the shopper to the gateway.
   */
  placeOrder: publicProcedure
    .meta(openapi({ method: "POST", path: "/checkout/orders" }))
    .input(placeOrderSchema)
    .handler(async ({ input, context, errors }) => {
      try {
        return await placeOrder(input, context.session?.user.id ?? null);
      } catch (error) {
        if (error instanceof CheckoutError)
          throw errors.UNPROCESSABLE_CONTENT({
            message: error.message,
            cause: error,
          });
        throw error;
      }
    }),

  /**
   * "Pay now": a new payment attempt for a Pending Payment order that hasn't
   * expired. The owner (or anyone, for a Guest order) gets `{ redirectUrl }`.
   */
  payOrder: publicProcedure
    .meta(openapi({ method: "POST", path: "/checkout/orders/{id}/pay" }))
    .input(z.object({ id: z.uuid() }))
    .handler(async ({ input, context, errors }) => {
      let result;
      try {
        result = await payOrder(input.id, context.session?.user.id ?? null);
      } catch (error) {
        if (error instanceof CheckoutError)
          throw errors.CONFLICT({ message: error.message, cause: error });
        throw error;
      }
      if (!result) throw errors.NOT_FOUND();
      return result;
    }),
};

export { checkoutRouter };
