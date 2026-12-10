"use client";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Link } from "@/components/ui/link";
import { Skeleton } from "@/components/ui/skeleton";
import { PayNowButton } from "@/features/checkout/components/PayNowButton";
import { cancellationNote } from "@/features/orders/components/OrderStatusNote";
import { useOrder } from "@/features/orders/hooks/use-orders";
import type { Order } from "@/features/orders/types";
import {
  PAYMENT_EXPIRED_NOTE,
  PENDING_PAYMENT_TTL_MINUTES,
} from "@/features/orders/utils/payment-deadline";
import { formatDateTime, formatPrice } from "@/lib/format";
import { CreditCardNotAcceptIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useSearchParams } from "next/navigation";

function PaymentFailedSkeleton() {
  return (
    <div className="flex flex-col items-center gap-4" aria-busy="true">
      <Skeleton className="size-12 rounded-full" />
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-4 w-96 max-w-full" />
    </div>
  );
}

/** What to tell the buyer about the order behind a failed payment. */
function describe(order: Order | undefined, expired: boolean) {
  if (!order) return "We couldn’t confirm a payment for this order.";
  const which = `Order ${order.number} (${formatPrice(order.totals.total)})`;
  if (expired || cancellationNote(order) === PAYMENT_EXPIRED_NOTE)
    return `${which} wasn’t paid within ${PENDING_PAYMENT_TTL_MINUTES} minutes of being placed, so it was cancelled and its items went back in stock. The payment wasn’t accepted.`;
  if (order.status === "cancelled")
    return `${which} wasn’t paid, so it was cancelled and its items went back in stock.`;
  if (order.status === "pending")
    return `${which} hasn’t been paid yet. Its items are held until ${order.payBy ? formatDateTime(order.payBy) : "the payment window closes"}; pay now to keep them.`;
  return `${which} hasn’t been paid, so it won’t be sent.`;
}

/**
 * Reads `?order=` and `?reason=expired` (so it renders inside Suspense) after
 * a failed payment.
 */
function PaymentFailed() {
  const params = useSearchParams();
  const orderId = params.get("order");
  const expired = params.get("reason") === "expired";
  const { order, hydrated } = useOrder(orderId);

  if (!hydrated) return <PaymentFailedSkeleton />;

  return (
    <Empty className="py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <HugeiconsIcon icon={CreditCardNotAcceptIcon} strokeWidth={2} />
        </EmptyMedia>
        <EmptyTitle>
          {expired
            ? "This order has expired"
            : "Your payment didn’t go through"}
        </EmptyTitle>
        <EmptyDescription>
          {describe(order, expired)} If money left your account, your bank
          returns it within 72 hours.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row flex-wrap justify-center">
        {order && <PayNowButton order={order} />}
        <Button
          variant={order?.status === "pending" ? "outline" : "default"}
          nativeButton={false}
          render={<Link href="/products" />}
        >
          Continue shopping
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/account/orders" />}
        >
          Order history
        </Button>
      </EmptyContent>
    </Empty>
  );
}

export { PaymentFailed, PaymentFailedSkeleton };
