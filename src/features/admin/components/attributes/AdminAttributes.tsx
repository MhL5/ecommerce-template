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
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { AttributeFormSheet } from "@/features/admin/components/attributes/AttributeFormSheet";
import {
  useAdminAttributes,
  useAttributeActions,
} from "@/features/admin/hooks/use-attributes";
import type { AdminAttribute } from "@/features/admin/types";
import { ATTRIBUTE_TYPES } from "@/features/admin/utils/attribute-values";
import { toastError } from "@/features/admin/utils/errors";
import { useSession } from "@/features/auth/hooks/use-session";
import { pluralize } from "@/lib/format";
import {
  Add01Icon,
  Delete02Icon,
  Edit02Icon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";

const typeLabels = Object.fromEntries(
  ATTRIBUTE_TYPES.map((type) => [type.value, type.label]),
);

/** How many option badges a row shows before "+n more". */
const SHOWN_OPTIONS = 4;

function AttributeRowActions({
  attribute,
  onEdit,
}: {
  attribute: AdminAttribute;
  onEdit: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { deleteAttribute } = useAttributeActions();
  const inUse = attribute.productCount > 0;

  async function remove() {
    setDeleting(true);
    try {
      await deleteAttribute(attribute.id);
      setConfirmDelete(false);
      toast.add({ title: "Attribute deleted", description: attribute.name });
    } catch (error) {
      toastError("Couldn’t delete the attribute", error);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${attribute.name}`}
            />
          }
        >
          <HugeiconsIcon icon={MoreHorizontalIcon} strokeWidth={2} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={onEdit}>
              <HugeiconsIcon icon={Edit02Icon} strokeWidth={2} />
              Edit
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setConfirmDelete(true)}
            >
              <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
              Delete
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {inUse
                ? `${attribute.name} is in use`
                : `Delete ${attribute.name}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {inUse
                ? `It’s set on ${pluralize(attribute.productCount, "product")}. Remove it from them in the product form first, or switch off “Filter” to hide it from the shop’s filters.`
                : "It disappears from the product form and the shop’s filters. This can’t be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{inUse ? "Close" : "Cancel"}</AlertDialogCancel>
            {!inUse && (
              <AlertDialogAction
                variant="destructive"
                disabled={deleting}
                onClick={() => void remove()}
              >
                Delete attribute
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function AttributesPanel() {
  const { attributes, hydrated } = useAdminAttributes();
  const { setAttributeFilterable } = useAttributeActions();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminAttribute | null>(null);
  // Bumped on every open so the form starts fresh each time.
  const [formKey, setFormKey] = useState(0);

  if (!hydrated) return <AdminSkeleton />;

  const filterableCount = attributes.filter(
    (entry) => entry.isFilterable,
  ).length;

  async function toggleFilterable(
    attribute: AdminAttribute,
    isFilterable: boolean,
  ) {
    try {
      await setAttributeFilterable(attribute.id, isFilterable);
      toast.add({
        title: isFilterable
          ? "Shown as a filter in the shop"
          : "Hidden from the shop’s filters",
        description: attribute.name,
      });
    } catch (error) {
      toastError("Couldn’t update the attribute", error);
    }
  }

  function openForm(attribute: AdminAttribute | null) {
    setEditing(attribute);
    setFormKey((key) => key + 1);
    setFormOpen(true);
  }

  return (
    <>
      <AdminPageHeader
        title="Attributes"
        description="Facts products share, such as Material or Weight. Set them in the product form; filterable ones become filters in the shop."
        actions={
          <Button onClick={() => openForm(null)}>
            <HugeiconsIcon
              icon={Add01Icon}
              strokeWidth={2}
              data-icon="inline-start"
            />
            Add attribute
          </Button>
        }
      />

      <Card className="gap-0 pb-0">
        <CardHeader className="border-b pb-4">
          <CardTitle>
            {pluralize(attributes.length, "attribute")}
            <span className="font-normal text-muted-foreground">
              {" "}
              · {filterableCount} shown as filters
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {attributes.length === 0 ? (
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyTitle>No attributes</EmptyTitle>
                <EmptyDescription>
                  Add one, such as Material, to describe and filter products.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => openForm(null)}>Add attribute</Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="ps-6">Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Values</TableHead>
                  <TableHead className="text-end">Products</TableHead>
                  <TableHead>Filter</TableHead>
                  <TableHead className="pe-6">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attributes.map((attribute) => (
                  <TableRow key={attribute.id}>
                    <TableCell className="ps-6">
                      <span className="flex flex-col">
                        <span className="font-medium">{attribute.name}</span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {attribute.slug}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>
                      {typeLabels[attribute.type]}
                      {attribute.unit && (
                        <span className="text-muted-foreground">
                          {" "}
                          ({attribute.unit})
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {attribute.options.length === 0 ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <span className="flex max-w-80 flex-wrap gap-1">
                          {attribute.options
                            .slice(0, SHOWN_OPTIONS)
                            .map((option) => (
                              <Badge key={option.id} variant="outline">
                                {option.value}
                              </Badge>
                            ))}
                          {attribute.options.length > SHOWN_OPTIONS && (
                            <Badge variant="secondary">
                              +{attribute.options.length - SHOWN_OPTIONS} more
                            </Badge>
                          )}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">
                      {attribute.productCount}
                    </TableCell>
                    <TableCell>
                      <Switch
                        size="sm"
                        checked={attribute.isFilterable}
                        aria-label={`Show ${attribute.name} as a filter`}
                        onCheckedChange={(checked) =>
                          void toggleFilterable(attribute, checked)
                        }
                      />
                    </TableCell>
                    <TableCell className="pe-6 text-end">
                      <AttributeRowActions
                        attribute={attribute}
                        onEdit={() => openForm(attribute)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AttributeFormSheet
        key={formKey}
        attribute={editing}
        open={formOpen}
        onOpenChange={setFormOpen}
      />
    </>
  );
}

function AdminAttributes() {
  const { isAdmin } = useSession();
  if (!isAdmin) return <AdminSkeleton />;
  return <AttributesPanel />;
}

export { AdminAttributes };
