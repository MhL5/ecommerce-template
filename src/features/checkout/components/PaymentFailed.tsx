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
import { useOrder } from "@/features/orders/hooks/use-orders";
import { formatPrice } from "@/lib/format";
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

/** Reads `?order=` (so it renders inside Suspense) after a failed payment. */
function PaymentFailed() {
  const orderId = useSearchParams().get("order");
  const { order, hydrated } = useOrder(orderId);

  if (!hydrated) return <PaymentFailedSkeleton />;

  return (
    <Empty className="py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <HugeiconsIcon icon={CreditCardNotAcceptIcon} strokeWidth={2} />
        </EmptyMedia>
        <EmptyTitle>Your payment didn’t go through</EmptyTitle>
        <EmptyDescription>
          {order
            ? `Order ${order.number} (${formatPrice(order.totals.total)}) hasn’t been paid, so it won’t be sent.`
            : "We couldn’t confirm a payment for this order."}{" "}
          If money left your account, your bank returns it within 72 hours.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row justify-center">
        <Button nativeButton={false} render={<Link href="/products" />}>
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
