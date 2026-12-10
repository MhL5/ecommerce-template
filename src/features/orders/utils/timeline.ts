import type { Order, OrderStatus } from "@/features/orders/types";

type TimelineStep = {
  status: OrderStatus;
  label: string;
  /** When it happened; missing for steps not reached yet. */
  at?: string;
  done: boolean;
};

const stepLabels: Record<OrderStatus, string> = {
  pending: "Order placed",
  processing: "Paid",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** Placed → paid → shipped → delivered, or placed → cancelled. */
function getOrderTimeline(order: Order): TimelineStep[] {
  const reachedAt = (status: OrderStatus) =>
    order.statusHistory?.findLast((event) => event.status === status)?.at;
  const path: OrderStatus[] =
    order.status === "cancelled"
      ? ["pending", "cancelled"]
      : ["pending", "processing", "shipped", "delivered"];
  const currentIndex = path.indexOf(order.status);

  return path.map((status, index) => {
    const done = index <= currentIndex;
    // Orders from before online payment have no separate "paid" event.
    const at =
      status === "pending"
        ? order.createdAt
        : (reachedAt(status) ??
          (status === "processing" && done ? order.createdAt : undefined));
    return { status, label: stepLabels[status], ...(at ? { at } : {}), done };
  });
}

export { getOrderTimeline, type TimelineStep };
