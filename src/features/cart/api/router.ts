import {
  findCartId,
  loadCart,
  resolveVariant,
} from "@/features/cart/server/cart";
import { MAX_QUANTITY_PER_LINE } from "@/features/cart/utils/lines";
import { publicProcedure } from "@/lib/orpc/base";
import { db } from "@/prisma/db";
import { openapi } from "@orpc/openapi";
import { z } from "zod";

const lineKey = z.object({
  productId: z.uuid(),
  /** Required for products with options; omitted for the rest. */
  variantId: z.uuid().optional(),
});

const owner = (context: { session: { user: { id: string } } | null }) => ({
  userId: context.session?.user.id ?? null,
});

/** The shopper's cart, signed in or not. Every mutation returns the new cart. */
const cartRouter = {
  get: publicProcedure
    .meta(openapi({ method: "GET", path: "/cart" }))
    .handler(async ({ context }) =>
      loadCart(await findCartId(owner(context), { create: false })),
    ),

  /** Adds units (merging with an existing line), clamped to stock and the per-line cap. */
  add: publicProcedure
    .meta(openapi({ method: "POST", path: "/cart/items" }))
    .input(
      lineKey.extend({
        quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_LINE),
      }),
    )
    .handler(async ({ input, context, errors }) => {
      const variant = await resolveVariant(input.productId, input.variantId);
      if (!variant)
        throw errors.NOT_FOUND({ message: "That product isn’t available" });

      const cartId = (await findCartId(owner(context), { create: true }))!;
      const existing = await db.cartItem.findUnique({
        where: { cartId_variantId: { cartId, variantId: variant.id } },
      });
      const current = existing?.quantity ?? 0;
      const next = Math.min(
        current + input.quantity,
        variant.stock,
        MAX_QUANTITY_PER_LINE,
      );
      const added = Math.max(0, next - current);

      if (added > 0)
        await db.cartItem.upsert({
          where: { cartId_variantId: { cartId, variantId: variant.id } },
          create: { cartId, variantId: variant.id, quantity: next },
          update: { quantity: next },
        });

      return { added, cart: await loadCart(cartId) };
    }),

  /** Sets a line's quantity (clamped to stock); 0 removes it. */
  setQuantity: publicProcedure
    .meta(openapi({ method: "PATCH", path: "/cart/items" }))
    .input(lineKey.extend({ quantity: z.number().int().min(0) }))
    .handler(async ({ input, context }) => {
      const cartId = await findCartId(owner(context), { create: false });
      const variant = await resolveVariant(input.productId, input.variantId);
      if (cartId && variant) {
        const where = { cartId, variantId: variant.id };
        const quantity = Math.min(
          input.quantity,
          variant.stock,
          MAX_QUANTITY_PER_LINE,
        );
        if (quantity <= 0) await db.cartItem.deleteMany({ where });
        else await db.cartItem.updateMany({ where, data: { quantity } });
      }
      return loadCart(cartId);
    }),

  remove: publicProcedure
    .meta(openapi({ method: "DELETE", path: "/cart/items" }))
    .input(lineKey)
    .handler(async ({ input, context }) => {
      const cartId = await findCartId(owner(context), { create: false });
      if (cartId) {
        // Without a variant id, remove whatever line the product has.
        await db.cartItem.deleteMany({
          where: {
            cartId,
            variant: { productId: input.productId },
            ...(input.variantId ? { variantId: input.variantId } : {}),
          },
        });
      }
      return loadCart(cartId);
    }),

  clear: publicProcedure
    .meta(openapi({ method: "DELETE", path: "/cart" }))
    .handler(async ({ context }) => {
      const cartId = await findCartId(owner(context), { create: false });
      if (cartId) await db.cartItem.deleteMany({ where: { cartId } });
      return loadCart(cartId);
    }),
};

export { cartRouter };
