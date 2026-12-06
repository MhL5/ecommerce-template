import { orderInclude, toOrder } from "@/features/orders/server/mappers";
import { changeOrderStatus } from "@/features/orders/server/status";
import { canCustomerCancel } from "@/features/orders/utils/status";
import { authedProcedure, publicProcedure } from "@/lib/orpc/base";
import { db } from "@/prisma/db";
import { openapi } from "@orpc/openapi";
import { z } from "zod";

/** Orders as their shopper sees them. Admin views are in `admin.orders`. */
const ordersRouter = {
  /**
   * The signed-in user's orders, newest first: placed while signed in, plus
   * guest orders with the same email once that email is verified.
   */
  mine: authedProcedure
    .meta(openapi({ method: "GET", path: "/orders" }))
    .handler(async ({ context }) => {
      const { id, email, emailVerified } = context.user;
      const rows = await db.order.findMany({
        where: {
          OR: [
            { userId: id },
            ...(emailVerified
              ? [
                  {
                    userId: null,
                    email: { equals: email, mode: "insensitive" as const },
                  },
                ]
              : []),
          ],
        },
        include: orderInclude,
        orderBy: { createdAt: "desc" },
      });
      return rows.map(toOrder);
    }),

  /**
   * One order: its owner and admins can read it, and a guest order can be
   * read by anyone holding its (unguessable) id, e.g. the confirmation page.
   */
  byId: publicProcedure
    .meta(openapi({ method: "GET", path: "/orders/{id}" }))
    .input(z.object({ id: z.uuid() }))
    .handler(async ({ input, context, errors }) => {
      const row = await db.order.findUnique({
        where: { id: input.id },
        include: orderInclude,
      });
      const user = context.session?.user;
      const allowed =
        row &&
        (row.userId === null ||
          row.userId === user?.id ||
          user?.role === "admin");
      if (!allowed) throw errors.NOT_FOUND();
      return toOrder(row);
    }),

  /** Shoppers may cancel their own order while it's still processing. */
  cancel: authedProcedure
    .meta(openapi({ method: "POST", path: "/orders/{id}/cancel" }))
    .input(z.object({ id: z.uuid() }))
    .handler(async ({ input, context, errors }) => {
      const row = await db.order.findFirst({
        where: { id: input.id, userId: context.user.id },
        include: orderInclude,
      });
      if (!row) throw errors.NOT_FOUND();
      if (!canCustomerCancel(toOrder(row)))
        throw errors.CONFLICT({
          message: "This order can no longer be cancelled",
        });

      const result = await changeOrderStatus(
        row.id,
        "cancelled",
        context.user.id,
      );
      if (!result.ok)
        throw errors.CONFLICT({
          message: "This order can no longer be cancelled",
        });
      return result.order;
    }),
};

export { ordersRouter };
