import type { ManualOrderStatus } from "@/features/orders/types";
import {
  PAYMENT_EXPIRED_NOTE,
  expiryCutoff,
} from "@/features/orders/utils/payment-deadline";
import { STATUS_FLOW } from "@/features/orders/utils/status";
import { revalidateCatalog } from "@/features/products/server/revalidate";
import { db } from "@/prisma/db";
import type { Prisma } from "@/prisma/generated/client";

import { orderInclude, toOrder, toStatus } from "./mappers";

type Tx = Prisma.TransactionClient;

type ChangeResult =
  | { ok: true; order: ReturnType<typeof toOrder> }
  | { ok: false; reason: "not-found" | "invalid-transition" };

/**
 * Puts a cancelled order's units back on their Variants and frees its
 * discount redemption. Call it once, right after the conditional update that
 * cancelled the order, so it can't run twice.
 */
async function releaseOrder(tx: Tx, orderId: string) {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      items: { select: { variantId: true, quantity: true } },
      discountRedemptions: { select: { id: true, discountId: true } },
    },
  });
  for (const item of order.items) {
    // Lines whose Variant was deleted since have nothing to go back to.
    if (!item.variantId) continue;
    await tx.productVariant.updateMany({
      where: { id: item.variantId, trackInventory: true },
      data: { stock: { increment: item.quantity } },
    });
  }
  for (const redemption of order.discountRedemptions) {
    await tx.discountRedemption.delete({ where: { id: redemption.id } });
    await tx.discount.updateMany({
      where: { id: redemption.discountId, usedCount: { gt: 0 } },
      data: { usedCount: { decrement: 1 } },
    });
  }
}

/**
 * Moves an order to `status` if the flow allows it and records the event.
 * Cancelling puts the units back in stock, refunds the payment and frees the
 * discount redemption.
 */
async function changeOrderStatus(
  orderId: string,
  status: ManualOrderStatus,
  actorId: string | null,
): Promise<ChangeResult> {
  const result = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, total: true },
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
      await tx.payment.updateMany({
        where: { orderId: order.id, status: { in: ["paid", "authorized"] } },
        data: { status: "refunded", refundedAmount: order.total },
      });
      await releaseOrder(tx, order.id);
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

/**
 * Cancels a Pending Payment order that won't be paid (the payment failed or
 * ran out of time): records `note` on the timeline, fails its pending
 * Payments with `note` as the reason, and puts the stock back. Only a
 * still-pending order is touched, so a paid or already-cancelled one is left
 * alone and the stock never goes back twice. Resolves whether it cancelled.
 *
 * Runs inside the caller's transaction; the caller revalidates the catalogue.
 */
async function cancelUnpaidOrder(tx: Tx, orderId: string, note: string) {
  const moved = await tx.order.updateMany({
    where: { id: orderId, status: "pending" },
    data: {
      status: "cancelled",
      paymentStatus: "failed",
      cancelledAt: new Date(),
    },
  });
  if (moved.count === 0) return false;

  await tx.orderStatusEvent.create({
    data: { orderId, status: "cancelled", note },
  });
  await tx.payment.updateMany({
    where: { orderId, status: "pending" },
    data: { status: "failed", failureReason: note },
  });
  await releaseOrder(tx, orderId);
  return true;
}

/** At most this many orders per sweep; the next run picks up the rest. */
const EXPIRY_BATCH_SIZE = 200;

/**
 * Cancels every Pending Payment order placed more than
 * `PENDING_PAYMENT_TTL_MINUTES` before `now` and returns their stock.
 *
 * Safe to run at any time, as often as you like and concurrently: each order
 * is cancelled in its own transaction that first locks its row
 * (`FOR UPDATE SKIP LOCKED`). An order a payment callback is verifying right
 * now is locked, so it is skipped (and either paid by the callback, or
 * cancelled by the next sweep); an order another sweep is cancelling is
 * skipped too, and the conditional update in `cancelUnpaidOrder` makes a
 * repeat a no-op.
 */
async function expirePendingOrders(now: Date = new Date()) {
  const cutoff = expiryCutoff(now);
  const candidates = await db.order.findMany({
    where: { status: "pending", createdAt: { lte: cutoff } },
    select: { id: true },
    orderBy: { createdAt: "asc" },
    take: EXPIRY_BATCH_SIZE,
  });

  const cancelled: string[] = [];
  for (const { id } of candidates) {
    const done = await db.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "order"
        WHERE id = ${id}::uuid AND status = 'pending' AND created_at <= ${cutoff}
        FOR UPDATE SKIP LOCKED`;
      if (locked.length === 0) return false;
      return cancelUnpaidOrder(tx, id, PAYMENT_EXPIRED_NOTE);
    });
    if (done) cancelled.push(id);
  }

  if (cancelled.length > 0) revalidateCatalog();
  return { cancelled };
}

export { cancelUnpaidOrder, changeOrderStatus, expirePendingOrders, type Tx };
