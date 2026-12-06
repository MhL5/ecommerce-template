import type { Order, OrderStatus } from "@/features/orders/types";

/** Valid next steps from each status; cancelled and delivered are final. */
const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

function canCustomerCancel(order: Pick<Order, "status">) {
  return order.status === "processing";
}

export { canCustomerCancel, STATUS_FLOW };
