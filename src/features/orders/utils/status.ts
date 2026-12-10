import type {
  ManualOrderStatus,
  Order,
  OrderStatus,
} from "@/features/orders/types";

/**
 * Valid manual next steps from each status; cancelled and delivered are final.
 * A Pending Payment order moves on only through its payment.
 */
const STATUS_FLOW: Record<OrderStatus, ManualOrderStatus[]> = {
  pending: [],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

function canCustomerCancel(order: Pick<Order, "status">) {
  return order.status === "processing";
}

export { canCustomerCancel, STATUS_FLOW };
