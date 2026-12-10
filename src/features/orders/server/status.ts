import type { ManualOrderStatus } from "@/features/orders/types";
import {
  type TransitionCheck,
  checkTransition,
} from "@/features/orders/utils/status";
import { revalidateCatalog } from "@/features/products/server/revalidate";
import { db } from "@/prisma/db";

import { orderInclude, toOrder, toPaymentStatus, toStatus } from "./mappers";

type ChangeResult =
  | { ok: true; order: ReturnType<typeof toOrder> }
  | {
      ok: false;
      reason: "not-found" | Extract<TransitionCheck, { ok: false }>["reason"];
    };

/** Extra facts some changes record. */
type ChangeDetails = {
  /** Required to ship. */
  trackingCode?: string;
  /** Optional, when shipping. */
  deliveryCompany?: string;
  /** Optional note on a refund, e.g. the bank reference. */
  note?: string;
};

/** "Tracking code ABC123 (Post)", for the shipped event. */
function shippedNote(trackingCode: string, deliveryCompany?: string) {
  return deliveryCompany
    ? `Tracking code ${trackingCode} (${deliveryCompany})`
    : `Tracking code ${trackingCode}`;
}

/**
 * Moves an order to `status` if `checkTransition` allows it and records the
 * event. Cancelling puts the units back in stock, refunds the mock payment and
 * frees the discount redemption. Shipping stores the Tracking Code. Marking
 * Refunded only records money returned outside the store: it never restocks.
 */
async function changeOrderStatus(
  orderId: string,
  status: ManualOrderStatus,
  actorId: string | null,
  details: ChangeDetails = {},
): Promise<ChangeResult> {
  const trackingCode = details.trackingCode?.trim();
  const deliveryCompany = details.deliveryCompany?.trim() || undefined;
  const note = details.note?.trim() || undefined;

  const result = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true, discountRedemptions: true },
    });
    if (!order) return "not-found" as const;
    const check = checkTransition({
      from: toStatus(order.status),
      to: status,
      trackingCode,
      paymentStatus: toPaymentStatus(order.paymentStatus),
    });
    if (!check.ok) return check.reason;

    // Guards against two concurrent changes from the same starting status.
    const moved = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: {
        status,
        ...(status === "cancelled"
          ? { cancelledAt: new Date(), paymentStatus: "refunded" }
          : {}),
        ...(status === "shipped"
          ? { trackingCode, deliveryCompany: deliveryCompany ?? null }
          : {}),
        ...(status === "refunded" ? { paymentStatus: "refunded" } : {}),
      },
    });
    if (moved.count === 0) return "invalid-transition" as const;

    await tx.orderStatusEvent.create({
      data: {
        orderId: order.id,
        status,
        actorId,
        note:
          status === "cancelled"
            ? "Cancelled and restocked"
            : status === "shipped" && trackingCode
              ? shippedNote(trackingCode, deliveryCompany)
              : status === "refunded"
                ? (note ?? null)
                : null,
      },
    });

    if (status === "refunded") {
      // The whole amount went back outside the store. A cancelled order's
      // payment may already read refunded; this keeps it at the full amount.
      await tx.payment.updateMany({
        where: {
          orderId: order.id,
          status: { in: ["paid", "authorized", "partially_refunded"] },
        },
        data: { status: "refunded", refundedAmount: order.total },
      });
    }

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
  const order = toOrder(result);
  afterStatusChange(order, status);
  return { ok: true, order };
}

/**
 * Runs once a status change has committed. Side effects that must never roll
 * the change back belong here, e.g. the Shipped SMS with the Tracking Code
 * (#9; `order.trackingCode` is set when `status === "shipped"`).
 */
function afterStatusChange(
  _order: ReturnType<typeof toOrder>,
  status: ManualOrderStatus,
) {
  if (status === "cancelled") revalidateCatalog();
}

export { changeOrderStatus, type ChangeDetails };
