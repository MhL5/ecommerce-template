"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useCancelOrder } from "@/features/orders/hooks/use-orders";
import type { Order } from "@/features/orders/types";
import { canCustomerCancel } from "@/features/orders/utils/status";
import { errorMessage } from "@/lib/errorMessage";
import { useState } from "react";

/** Lets a customer cancel an order that hasn't shipped yet. */
function CancelOrderButton({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const { cancelOrder, isPending } = useCancelOrder();

  if (!canCustomerCancel(order)) return null;

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button variant="destructive" size="sm" />}>
        Cancel order
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel order {order.number}?</AlertDialogTitle>
          <AlertDialogDescription>
            It hasn’t shipped yet, so you can still cancel. Your payment is
            refunded and the items go back in stock.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep order</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isPending}
            onClick={async () => {
              try {
                await cancelOrder(order.id);
                toast.add({
                  title: "Order cancelled",
                  description: order.number,
                });
              } catch (error) {
                toast.add({
                  type: "error",
                  title: "Couldn’t cancel the order",
                  description: errorMessage(error),
                });
              }
              setOpen(false);
            }}
          >
            Cancel order
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export { CancelOrderButton };
