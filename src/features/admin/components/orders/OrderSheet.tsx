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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { toastError } from "@/features/admin/utils/errors";
import { OrderDetails } from "@/features/orders/components/OrderDetails";
import {
  ORDER_STATUS_LABELS,
  OrderStatusBadge,
} from "@/features/orders/components/OrderStatusBadge";
import { useSetOrderStatus } from "@/features/orders/hooks/use-orders";
import type {
  ManualOrderStatus,
  Order,
  OrderStatus,
} from "@/features/orders/types";
import { STATUS_FLOW } from "@/features/orders/utils/status";
import { formatDateTime } from "@/lib/format";
import { useState } from "react";

const actionLabels: Partial<Record<OrderStatus, string>> = {
  shipped: "Mark as shipped",
  delivered: "Mark as delivered",
};

function CancelButton({
  order,
  pending,
  onCancel,
}: {
  order: Order;
  pending: boolean;
  /** Resolves `true` once the order is cancelled. */
  onCancel: () => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button variant="destructive" />}>
        Cancel order
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel {order.number}?</AlertDialogTitle>
          <AlertDialogDescription>
            The customer sees it as cancelled and the items go back into stock.
            This can’t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep order</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={async () => {
              if (await onCancel()) setOpen(false);
            }}
          >
            Cancel order
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Order detail with the next fulfilment steps the status flow allows. */
function OrderSheet({
  order,
  open,
  onOpenChange,
}: {
  order: Order | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { setOrderStatus, isPending } = useSetOrderStatus();

  /** Moves the order on; cancelling also restocks its items (server-side). */
  async function moveTo(target: Order, next: ManualOrderStatus) {
    try {
      await setOrderStatus(target.id, next);
      toast.add(
        next === "cancelled"
          ? { title: "Order cancelled", description: target.number }
          : {
              type: "success",
              title: `Marked as ${ORDER_STATUS_LABELS[next].toLowerCase()}`,
              description: target.number,
            },
      );
      return true;
    } catch (error) {
      toastError("Couldn’t update the order", error);
      return false;
    }
  }

  return (
    <Sheet open={open && !!order} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-2xl">
        {order && (
          <>
            <SheetHeader className="border-b">
              <div className="flex items-center gap-2 pe-8">
                <SheetTitle>Order {order.number}</SheetTitle>
                <OrderStatusBadge status={order.status} />
              </div>
              <SheetDescription>
                Placed {formatDateTime(order.createdAt)} by{" "}
                {order.shippingAddress.recipientName} ({order.email})
                {order.userId ? "" : " · guest checkout"}
              </SheetDescription>
            </SheetHeader>
            <ScrollArea className="min-h-0 flex-1">
              <div className="flex flex-col gap-6 p-4">
                <OrderDetails order={order} />
                <Separator />
                <div className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">Fulfilment</span>
                  <span className="text-muted-foreground">
                    Pending payment → Processing → Shipped → Delivered. Paid
                    orders can be cancelled until they ship; unpaid ones are
                    cancelled automatically.
                  </span>
                </div>
              </div>
            </ScrollArea>
            <SheetFooter className="flex-row flex-wrap justify-end border-t">
              {STATUS_FLOW[order.status].length === 0 ? (
                <p className="me-auto self-center text-sm text-muted-foreground">
                  {order.status === "pending"
                    ? `Waiting for the customer’s payment${order.payBy ? ` until ${formatDateTime(order.payBy)}` : ""}; cancelled and restocked automatically if it doesn’t arrive.`
                    : `${ORDER_STATUS_LABELS[order.status]} — nothing left to do.`}
                </p>
              ) : (
                STATUS_FLOW[order.status].map((next) =>
                  next === "cancelled" ? (
                    <CancelButton
                      key={next}
                      order={order}
                      pending={isPending}
                      onCancel={() => moveTo(order, next)}
                    />
                  ) : (
                    <Button
                      key={next}
                      disabled={isPending}
                      onClick={() => void moveTo(order, next)}
                    >
                      {actionLabels[next]}
                    </Button>
                  ),
                )
              )}
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export { OrderSheet };
