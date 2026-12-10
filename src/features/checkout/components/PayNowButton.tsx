"use client";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { usePayOrder } from "@/features/checkout/hooks/use-checkout";
import type { Order } from "@/features/orders/types";
import { errorMessage } from "@/lib/errorMessage";
import { type ComponentProps, useState } from "react";

/**
 * Starts a new payment attempt for a Pending Payment order and sends the
 * buyer to the gateway. Renders nothing for other orders, or once the order's
 * payment window has closed.
 */
function PayNowButton({
  order,
  size,
}: {
  order: Order;
  size?: ComponentProps<typeof Button>["size"];
}) {
  const { payOrder, isPending } = usePayOrder();
  const [redirecting, setRedirecting] = useState(false);
  // Read once per render; the server re-checks the deadline anyway.
  const [now] = useState(() => Date.now());

  if (
    order.status !== "pending" ||
    !order.payBy ||
    new Date(order.payBy).getTime() <= now
  )
    return null;

  return (
    <Button
      size={size}
      disabled={isPending || redirecting}
      onClick={async () => {
        try {
          const { redirectUrl } = await payOrder(order.id);
          setRedirecting(true);
          // The gateway is another site (or the fake gateway page in development).
          window.location.assign(redirectUrl);
        } catch (error) {
          toast.add({
            type: "error",
            title: "Couldn’t start the payment",
            description: errorMessage(error),
          });
        }
      }}
    >
      {redirecting ? "Redirecting…" : "Pay now"}
    </Button>
  );
}

export { PayNowButton };
