import { getProducts } from "@/features/products/server/queries";
import { authedProcedure } from "@/lib/orpc/base";
import { db } from "@/prisma/db";
import { openapi } from "@orpc/openapi";
import { z } from "zod";

async function savedIds(userId: string) {
  const rows = await db.wishlistItem.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { productId: true },
  });
  return rows.map((row) => row.productId);
}

/** The signed-in user's saved products. */
const wishlistRouter = {
  /** Saved products that are still sold, newest first. */
  list: authedProcedure
    .meta(openapi({ method: "GET", path: "/wishlist" }))
    .handler(async ({ context }) => {
      const [ids, catalog] = await Promise.all([
        savedIds(context.user.id),
        getProducts(),
      ]);
      const products = new Map(catalog.map((product) => [product.id, product]));
      return ids.flatMap((id) => {
        const product = products.get(id);
        return product ? [product] : [];
      });
    }),

  /** Just the ids, for hearts on product cards. */
  ids: authedProcedure
    .meta(openapi({ method: "GET", path: "/wishlist/ids" }))
    .handler(({ context }) => savedIds(context.user.id)),

  /** Adds or removes a product; returns whether it's saved afterwards. */
  toggle: authedProcedure
    .meta(openapi({ method: "POST", path: "/wishlist/toggle" }))
    .input(z.object({ productId: z.uuid() }))
    .handler(async ({ input, context, errors }) => {
      const key = { userId: context.user.id, productId: input.productId };
      const removed = await db.wishlistItem.deleteMany({ where: key });
      if (removed.count > 0) return { saved: false };

      const product = await db.product.findFirst({
        where: { id: input.productId, status: "active" },
        select: { id: true },
      });
      if (!product) throw errors.NOT_FOUND();
      await db.wishlistItem.create({ data: key });
      return { saved: true };
    }),

  clear: authedProcedure
    .meta(openapi({ method: "DELETE", path: "/wishlist" }))
    .handler(async ({ context }) => {
      await db.wishlistItem.deleteMany({ where: { userId: context.user.id } });
      return { ok: true };
    }),
};

export { wishlistRouter };
