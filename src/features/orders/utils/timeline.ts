import type { Order, OrderStatus } from "@/features/orders/types";

type TimelineStep = {
  status: OrderStatus;
  label: string;
  /** When it happened; missing for steps not reached yet. */
  at?: string;
  done: boolean;
  /** Extra line under the step, e.g. the Tracking Code on Shipped. */
  detail?: string;
};

const stepLabels: Record<OrderStatus, string> = {
  pending: "Order placed",
  processing: "Paid",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

/**
 * Placed → paid → shipped → delivered, or placed → cancelled; a refunded
 * order adds a Refunded step to whichever of the two it took.
 */
function getOrderTimeline(order: Order): TimelineStep[] {
  const reachedAt = (status: OrderStatus) =>
    order.statusHistory?.findLast((event) => event.status === status)?.at;
  const wasCancelled =
    order.status === "cancelled" ||
    (order.status === "refunded" && reachedAt("cancelled") !== undefined);
  const path: OrderStatus[] = [
    ...(wasCancelled
      ? (["pending", "cancelled"] as const)
      : (["pending", "processing", "shipped", "delivered"] as const)),
    ...(order.status === "refunded" ? (["refunded"] as const) : []),
  ];
  const currentIndex = path.indexOf(order.status);

  return path.map((status, index) => {
    const done = index <= currentIndex;
    // Orders from before online payment have no separate "paid" event.
    const at =
      status === "pending"
        ? order.createdAt
        : (reachedAt(status) ??
          (status === "processing" && done ? order.createdAt : undefined));
    const detail =
      status === "shipped" && order.trackingCode
        ? `Tracking code ${order.trackingCode}`
        : undefined;
    return {
      status,
      label: stepLabels[status],
      ...(at ? { at } : {}),
      done,
      ...(detail ? { detail } : {}),
    };
  });
}

export { getOrderTimeline, type TimelineStep };
