import { findDiscountCode } from "@/features/checkout/server/discounts";
import {
  CheckoutError,
  placeOrder,
} from "@/features/checkout/server/place-order";
import { getShippingMethods } from "@/features/checkout/server/shipping";
import { lookupDiscount } from "@/features/checkout/utils/discounts";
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
   * Checks a promo code against a subtotal (cents). Never throws for a bad
   * code: `{ ok: false, error }` is shown under the field.
   */
  validateDiscount: publicProcedure
    .use(codeGuessLimit)
    .meta(openapi({ method: "POST", path: "/checkout/discount" }))
    .input(
      z.object({
        code: z.string().max(40),
        subtotal: z.number().int().nonnegative(),
      }),
    )
    .handler(async ({ input }) =>
      lookupDiscount(
        input.code,
        input.subtotal,
        await findDiscountCode(input.code),
      ),
    ),

  /** Places an order from the shopper's cart (guest or signed in). */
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
};

export { checkoutRouter };
