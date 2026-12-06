import type { Order, OrderStatus } from "@/features/orders/types";

type TimelineStep = {
  status: OrderStatus;
  label: string;
  /** When it happened; missing for steps not reached yet. */
  at?: string;
  done: boolean;
};

const stepLabels: Record<OrderStatus, string> = {
  processing: "Order placed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** Placed → shipped → delivered, or placed → cancelled. */
function getOrderTimeline(order: Order): TimelineStep[] {
  const reachedAt = (status: OrderStatus) =>
    order.statusHistory?.findLast((event) => event.status === status)?.at;
  const path: OrderStatus[] =
    order.status === "cancelled"
      ? ["processing", "cancelled"]
      : ["processing", "shipped", "delivered"];
  const currentIndex = path.indexOf(order.status);

  return path.map((status, index) => ({
    status,
    label: stepLabels[status],
    at: status === "processing" ? order.createdAt : reachedAt(status),
    done: index <= currentIndex,
  }));
}

export { getOrderTimeline, type TimelineStep };
