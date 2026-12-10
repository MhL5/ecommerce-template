import { Badge } from "@/components/ui/badge";
import type { OrderStatus } from "@/features/orders/types";

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending payment",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

const variants = {
  pending: "outline",
  processing: "outline",
  shipped: "default",
  delivered: "secondary",
  cancelled: "destructive",
  refunded: "secondary",
} as const satisfies Record<OrderStatus, string>;

function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <Badge variant={variants[status]}>{ORDER_STATUS_LABELS[status]}</Badge>
  );
}

export { ORDER_STATUS_LABELS, OrderStatusBadge };
