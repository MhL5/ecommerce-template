"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { AdminPageHeader } from "@/features/admin/components/AdminPageHeader";
import { AdminSkeleton } from "@/features/admin/components/AdminSkeleton";
import { MoveButtons } from "@/features/admin/components/MoveButtons";
import { RowActions } from "@/features/admin/components/RowActions";
import { ShippingMethodFormSheet } from "@/features/admin/components/shipping/ShippingMethodFormSheet";
import {
  useAdminShippingMethods,
  useShippingMethodActions,
} from "@/features/admin/hooks/use-catalog-settings";
import type { AdminShippingMethod } from "@/features/admin/types";
import { describeDeliveryTime } from "@/features/admin/utils/catalog-settings-form";
import { toastError } from "@/features/admin/utils/errors";
import type { MoveDirection } from "@/features/admin/utils/reorder";
import { useSession } from "@/features/auth/hooks/use-session";
import { formatPrice, pluralize } from "@/lib/format";
import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";

function ShippingMethodsPanel() {
  const { methods, hydrated } = useAdminShippingMethods();
  const {
    setShippingMethodActive,
    moveShippingMethod,
    deleteShippingMethod,
    isMoving,
  } = useShippingMethodActions();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminShippingMethod | null>(null);
  // Bumped on every open so the form starts fresh each time.
  const [formKey, setFormKey] = useState(0);

  if (!hydrated) return <AdminSkeleton />;

  const activeCount = methods.filter((method) => method.isActive).length;

  function openForm(method: AdminShippingMethod | null) {
    setEditing(method);
    setFormKey((key) => key + 1);
    setFormOpen(true);
  }

  async function toggleActive(method: AdminShippingMethod, isActive: boolean) {
    try {
      await setShippingMethodActive(method.id, isActive);
      toast.add({
        title: isActive ? "Method switched on" : "Method switched off",
        description: method.name,
      });
    } catch (error) {
      toastError("Couldn’t update the Shipping Method", error);
    }
  }

  async function move(method: AdminShippingMethod, direction: MoveDirection) {
    try {
      await moveShippingMethod(method.id, direction);
    } catch (error) {
      toastError("Couldn’t move the Shipping Method", error);
    }
  }

  async function remove(method: AdminShippingMethod) {
    try {
      const { deleted } = await deleteShippingMethod(method.id);
      toast.add({
        title: deleted
          ? "Shipping Method deleted"
          : "Shipping Method deactivated",
        description: method.name,
      });
      return true;
    } catch (error) {
      toastError("Couldn’t delete the Shipping Method", error);
      return false;
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Shipping"
        description="Delivery options shoppers choose from at checkout, in order."
        actions={
          <Button onClick={() => openForm(null)}>
            <HugeiconsIcon
              icon={Add01Icon}
              strokeWidth={2}
              data-icon="inline-start"
            />
            Add method
          </Button>
        }
      />

      <Card className="gap-0 pb-0">
        <CardHeader className="border-b pb-4">
          <CardTitle>
            {pluralize(methods.length, "method")}
            <span className="font-normal text-muted-foreground">
              {" "}
              · {activeCount} active
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {methods.length === 0 ? (
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyTitle>No Shipping Methods</EmptyTitle>
                <EmptyDescription>
                  Shoppers can’t check out until there is one.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => openForm(null)}>Add method</Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-0 ps-6">
                    <span className="sr-only">Order</span>
                  </TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead className="text-end">Price</TableHead>
                  <TableHead>Delivery</TableHead>
                  <TableHead className="text-end">Orders</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>
                    <span className="sr-only">Active</span>
                  </TableHead>
                  <TableHead className="pe-6">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {methods.map((method, index) => {
                  const used = method.orderCount > 0;
                  return (
                    <TableRow key={method.id}>
                      <TableCell className="ps-6">
                        <MoveButtons
                          label={method.name}
                          isFirst={index === 0}
                          isLast={index === methods.length - 1}
                          disabled={isMoving}
                          onMove={(direction) => void move(method, direction)}
                        />
                      </TableCell>
                      <TableCell>
                        <span className="flex flex-col">
                          <span className="font-medium">{method.name}</span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {method.code}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        <span className="flex flex-col">
                          <span>
                            {method.price === 0
                              ? "Free"
                              : formatPrice(method.price)}
                          </span>
                          {method.freeOverSubtotal !== null && (
                            <span className="text-xs text-muted-foreground">
                              Free over {formatPrice(method.freeOverSubtotal)}
                            </span>
                          )}
                        </span>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {describeDeliveryTime(method) || "—"}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {method.orderCount}
                      </TableCell>
                      <TableCell>
                        {method.isActive ? (
                          <Badge>Active</Badge>
                        ) : (
                          <Badge variant="outline">Off</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Switch
                          size="sm"
                          checked={method.isActive}
                          aria-label={`${method.name} active`}
                          onCheckedChange={(checked) =>
                            void toggleActive(method, checked)
                          }
                        />
                      </TableCell>
                      <TableCell className="pe-6 text-end">
                        <RowActions
                          label={method.name}
                          onEdit={() => openForm(method)}
                          deleteLabel={used ? "Deactivate" : "Delete"}
                          confirmTitle={
                            used
                              ? `Deactivate ${method.name}?`
                              : `Delete ${method.name}?`
                          }
                          confirmDescription={
                            used
                              ? `${pluralize(method.orderCount, "order")} used it, so it’s kept for their records and switched off instead. Shoppers won’t see it at checkout.`
                              : "Shoppers won’t see it at checkout any more. This can’t be undone."
                          }
                          confirmLabel={used ? "Deactivate" : "Delete method"}
                          onDelete={() => remove(method)}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ShippingMethodFormSheet
        key={formKey}
        method={editing}
        open={formOpen}
        onOpenChange={setFormOpen}
      />
    </>
  );
}

function AdminShippingMethods() {
  const { isAdmin } = useSession();
  if (!isAdmin) return <AdminSkeleton />;
  return <ShippingMethodsPanel />;
}

export { AdminShippingMethods };
