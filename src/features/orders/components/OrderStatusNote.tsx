import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { Order } from "@/features/orders/types";
import { PENDING_PAYMENT_TTL_MINUTES } from "@/features/orders/utils/payment-deadline";
import { formatDateTime } from "@/lib/format";
import { Cancel01Icon, CreditCardPosIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

/** Why a cancelled order was cancelled, from its last status event. */
function cancellationNote(order: Order) {
  return order.statusHistory.findLast((event) => event.status === "cancelled")
    ?.note;
}

/**
 * Spells out the two states that need words: a Pending Payment order (pay by
 * when, or it's cancelled) and a Cancelled one (why). Nothing for the rest.
 */
function OrderStatusNote({ order }: { order: Order }) {
  if (order.status === "pending")
    return (
      <Alert>
        <HugeiconsIcon icon={CreditCardPosIcon} strokeWidth={2} />
        <AlertTitle>Waiting for payment</AlertTitle>
        <AlertDescription>
          {order.payBy
            ? `The items are held until ${formatDateTime(order.payBy)}. If the order isn’t paid by then, it’s cancelled and the items go back in stock.`
            : `The items are held for ${PENDING_PAYMENT_TTL_MINUTES} minutes after the order is placed.`}
        </AlertDescription>
      </Alert>
    );

  if (order.status === "cancelled") {
    const note = cancellationNote(order);
    return (
      <Alert variant="destructive">
        <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
        <AlertTitle>This order was cancelled</AlertTitle>
        {note && <AlertDescription>{note}.</AlertDescription>}
      </Alert>
    );
  }

  return null;
}

export { cancellationNote, OrderStatusNote };
