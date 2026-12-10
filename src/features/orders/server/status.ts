import type { ManualOrderStatus } from "@/features/orders/types";
import { STATUS_FLOW } from "@/features/orders/utils/status";
import { revalidateCatalog } from "@/features/products/server/revalidate";
import { db } from "@/prisma/db";

import { orderInclude, toOrder, toStatus } from "./mappers";

type ChangeResult =
  | { ok: true; order: ReturnType<typeof toOrder> }
  | { ok: false; reason: "not-found" | "invalid-transition" };

/**
 * Moves an order to `status` if the flow allows it and records the event.
 * Cancelling puts the units back in stock, refunds the mock payment and frees
 * the discount redemption.
 */
async function changeOrderStatus(
  orderId: string,
  status: ManualOrderStatus,
  actorId: string | null,
): Promise<ChangeResult> {
  const result = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true, discountRedemptions: true },
    });
    if (!order) return "not-found" as const;
    if (!STATUS_FLOW[toStatus(order.status)].includes(status))
      return "invalid-transition" as const;

    // Guards against two concurrent changes from the same starting status.
    const moved = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: {
        status,
        ...(status === "cancelled"
          ? { cancelledAt: new Date(), paymentStatus: "refunded" }
          : {}),
      },
    });
    if (moved.count === 0) return "invalid-transition" as const;

    await tx.orderStatusEvent.create({
      data: {
        orderId: order.id,
        status,
        actorId,
        note: status === "cancelled" ? "Cancelled and restocked" : null,
      },
    });

    if (status === "cancelled") {
      for (const item of order.items) {
        if (!item.variantId) continue;
        await tx.productVariant.updateMany({
          where: { id: item.variantId, trackInventory: true },
          data: { stock: { increment: item.quantity } },
        });
      }
      await tx.payment.updateMany({
        where: { orderId: order.id, status: { in: ["paid", "authorized"] } },
        data: { status: "refunded", refundedAmount: order.total },
      });
      for (const redemption of order.discountRedemptions) {
        await tx.discountRedemption.delete({ where: { id: redemption.id } });
        await tx.discount.updateMany({
          where: { id: redemption.discountId, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: 1 } },
        });
      }
    }

    return tx.order.findUniqueOrThrow({
      where: { id: order.id },
      include: orderInclude,
    });
  });

  if (typeof result === "string") return { ok: false, reason: result };
  if (status === "cancelled") revalidateCatalog();
  return { ok: true, order: toOrder(result) };
}

export { changeOrderStatus };
