import type {
  ManualOrderStatus,
  Order,
  OrderPaymentStatus,
  OrderStatus,
} from "@/features/orders/types";

/**
 * Valid manual next steps from each status; refunded is final. A Pending
 * Payment order moves on only through its payment. Cancelled and delivered
 * orders can only be marked Refunded (money returned outside the store).
 */
const STATUS_FLOW: Record<OrderStatus, ManualOrderStatus[]> = {
  pending: [],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["refunded"],
  cancelled: ["refunded"],
  refunded: [],
};

/** What a manual status change carries besides the target status. */
type TransitionInput = {
  from: OrderStatus;
  to: ManualOrderStatus;
  /** Required (non-blank) to ship. */
  trackingCode?: string | null;
  /** The order's payment status; only a paid order can be refunded. */
  paymentStatus: OrderPaymentStatus;
};

type TransitionCheck =
  | { ok: true }
  | {
      ok: false;
      reason: "invalid-transition" | "tracking-code-required" | "not-paid";
    };

/**
 * The single rule book for manual status changes, used by the server before
 * it writes anything and by the admin UI to offer the next steps.
 */
function checkTransition({
  from,
  to,
  trackingCode,
  paymentStatus,
}: TransitionInput): TransitionCheck {
  if (!STATUS_FLOW[from].includes(to))
    return { ok: false, reason: "invalid-transition" };
  if (to === "shipped" && !trackingCode?.trim())
    return { ok: false, reason: "tracking-code-required" };
  // Nothing to return if the money never arrived (e.g. an unpaid order
  // cancelled for non-payment).
  if (
    to === "refunded" &&
    paymentStatus !== "paid" &&
    paymentStatus !== "refunded"
  )
    return { ok: false, reason: "not-paid" };
  return { ok: true };
}

/** Whether an Admin can mark the order Refunded now. */
function canRefund(order: Pick<Order, "status" | "payment">) {
  return checkTransition({
    from: order.status,
    to: "refunded",
    paymentStatus: order.payment.status,
  }).ok;
}

function canCustomerCancel(order: Pick<Order, "status">) {
  return order.status === "processing";
}

export {
  canCustomerCancel,
  canRefund,
  checkTransition,
  STATUS_FLOW,
  type TransitionCheck,
};
