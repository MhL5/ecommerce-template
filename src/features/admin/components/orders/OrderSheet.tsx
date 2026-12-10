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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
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
import { TextField } from "@/components/ui/text-field";
import { Textarea } from "@/components/ui/textarea";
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
import { STATUS_FLOW, canRefund } from "@/features/orders/utils/status";
import { formatDateTime } from "@/lib/format";
import { useState } from "react";

const actionLabels: Partial<Record<OrderStatus, string>> = {
  delivered: "Mark as delivered",
};

type StatusDetails = Parameters<
  ReturnType<typeof useSetOrderStatus>["setOrderStatus"]
>[2];

/** Asks for the Tracking Code (required) before marking the order shipped. */
function ShipDialog({
  order,
  pending,
  onShip,
}: {
  order: Order;
  pending: boolean;
  /** Resolves `true` once the order is shipped. */
  onShip: (details: StatusDetails) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [trackingCode, setTrackingCode] = useState("");
  const [deliveryCompany, setDeliveryCompany] = useState("");
  const [error, setError] = useState<string | undefined>();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (next) {
          setTrackingCode("");
          setDeliveryCompany("");
          setError(undefined);
        }
      }}
    >
      <DialogTrigger render={<Button />}>Mark as shipped</DialogTrigger>
      <DialogContent>
        <form
          noValidate
          className="flex flex-col gap-6"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!trackingCode.trim()) {
              setError("Enter the tracking code from the delivery company");
              return;
            }
            const shipped = await onShip({
              trackingCode,
              ...(deliveryCompany.trim() ? { deliveryCompany } : {}),
            });
            if (shipped) setOpen(false);
          }}
        >
          <DialogHeader>
            <DialogTitle>Ship {order.number}</DialogTitle>
            <DialogDescription>
              The customer sees the tracking code on their order.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="gap-5">
            <TextField
              name="trackingCode"
              idPrefix="ship"
              label="Tracking code"
              autoComplete="off"
              maxLength={64}
              value={trackingCode}
              onChange={(event) => {
                setTrackingCode(event.target.value);
                setError(undefined);
              }}
              error={error}
            />
            <TextField
              name="deliveryCompany"
              idPrefix="ship"
              label="Delivery company"
              description="Optional, e.g. Post or Tipax."
              maxLength={64}
              value={deliveryCompany}
              onChange={(event) => setDeliveryCompany(event.target.value)}
            />
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              Mark as shipped
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Confirms that the money went back outside the store, with an optional note. */
function RefundDialog({
  order,
  pending,
  onRefund,
}: {
  order: Order;
  pending: boolean;
  /** Resolves `true` once the order is marked refunded. */
  onRefund: (details: StatusDetails) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (next) setNote("");
      }}
    >
      <DialogTrigger render={<Button variant="outline" />}>
        Mark as refunded
      </DialogTrigger>
      <DialogContent>
        <form
          noValidate
          className="flex flex-col gap-6"
          onSubmit={async (event) => {
            event.preventDefault();
            const refunded = await onRefund(note.trim() ? { note } : {});
            if (refunded) setOpen(false);
          }}
        >
          <DialogHeader>
            <DialogTitle>Mark {order.number} as refunded?</DialogTitle>
            <DialogDescription>
              Only do this once you’ve returned the money outside the store,
              e.g. by bank transfer. Nothing goes back into stock. This can’t be
              undone.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="refund-note">Note (optional)</FieldLabel>
            <Textarea
              id="refund-note"
              name="note"
              maxLength={500}
              placeholder="e.g. bank transfer reference"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              Mark as refunded
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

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
  // An unpaid cancelled order has nothing to refund.
  const nextSteps = order
    ? STATUS_FLOW[order.status].filter(
        (next) => next !== "refunded" || canRefund(order),
      )
    : [];

  /** Moves the order on; cancelling also restocks its items (server-side). */
  async function moveTo(
    target: Order,
    next: ManualOrderStatus,
    details?: StatusDetails,
  ) {
    try {
      await setOrderStatus(target.id, next, details);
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
                    Processing → Shipped (with a tracking code) → Delivered.
                    Orders can be cancelled until they ship. Cancelled or
                    delivered orders can be marked refunded once you’ve returned
                    the money outside the store.
                  </span>
                </div>
              </div>
            </ScrollArea>
            <SheetFooter className="flex-row flex-wrap justify-end border-t">
              {nextSteps.length === 0 ? (
                <p className="me-auto self-center text-sm text-muted-foreground">
                  {order.status === "pending"
                    ? "Waiting for the customer’s payment."
                    : `${ORDER_STATUS_LABELS[order.status]} — nothing left to do.`}
                </p>
              ) : (
                nextSteps.map((next) =>
                  next === "cancelled" ? (
                    <CancelButton
                      key={next}
                      order={order}
                      pending={isPending}
                      onCancel={() => moveTo(order, next)}
                    />
                  ) : next === "shipped" ? (
                    <ShipDialog
                      key={next}
                      order={order}
                      pending={isPending}
                      onShip={(details) => moveTo(order, next, details)}
                    />
                  ) : next === "refunded" ? (
                    <RefundDialog
                      key={next}
                      order={order}
                      pending={isPending}
                      onRefund={(details) => moveTo(order, next, details)}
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
