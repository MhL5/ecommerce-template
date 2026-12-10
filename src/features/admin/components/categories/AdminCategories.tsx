"use client";

import { Img } from "@/components/ui/Img";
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
import { CategoryFormSheet } from "@/features/admin/components/categories/CategoryFormSheet";
import {
  useAdminCategories,
  useCategoryActions,
} from "@/features/admin/hooks/use-catalog-settings";
import type { AdminCategory } from "@/features/admin/types";
import { toastError } from "@/features/admin/utils/errors";
import type { MoveDirection } from "@/features/admin/utils/reorder";
import { useSession } from "@/features/auth/hooks/use-session";
import { pluralize } from "@/lib/format";
import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";

function CategoriesPanel() {
  const { categories, hydrated } = useAdminCategories();
  const { moveCategory, deleteCategory, isMoving } = useCategoryActions();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  // Bumped on every open so the form starts fresh each time.
  const [formKey, setFormKey] = useState(0);

  if (!hydrated) return <AdminSkeleton />;

  const visibleCount = categories.filter(
    (category) => category.isActive,
  ).length;

  function openForm(category: AdminCategory | null) {
    setEditing(category);
    setFormKey((key) => key + 1);
    setFormOpen(true);
  }

  async function move(category: AdminCategory, direction: MoveDirection) {
    try {
      await moveCategory(category.id, direction);
    } catch (error) {
      toastError("Couldn’t move the category", error);
    }
  }

  async function remove(category: AdminCategory) {
    try {
      await deleteCategory(category.id);
      toast.add({ title: "Category deleted", description: category.name });
      return true;
    } catch (error) {
      toastError("Couldn’t delete the category", error);
      return false;
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Categories"
        description="How the shop groups products, in menu order."
        actions={
          <Button onClick={() => openForm(null)}>
            <HugeiconsIcon
              icon={Add01Icon}
              strokeWidth={2}
              data-icon="inline-start"
            />
            Add category
          </Button>
        }
      />

      <Card className="gap-0 pb-0">
        <CardHeader className="border-b pb-4">
          <CardTitle>
            {pluralize(categories.length, "category", "categories")}
            <span className="font-normal text-muted-foreground">
              {" "}
              · {visibleCount} shown in the shop
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {categories.length === 0 ? (
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyTitle>No categories</EmptyTitle>
                <EmptyDescription>
                  Create one to start grouping products.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => openForm(null)}>Add category</Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-0 ps-6">
                    <span className="sr-only">Order</span>
                  </TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead className="text-end">Products</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pe-6">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((category, index) => (
                  <TableRow key={category.id}>
                    <TableCell className="ps-6">
                      <MoveButtons
                        label={category.name}
                        isFirst={index === 0}
                        isLast={index === categories.length - 1}
                        disabled={isMoving}
                        onMove={(direction) => void move(category, direction)}
                      />
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-3">
                        <span className="relative size-9 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-foreground/10">
                          {category.image && (
                            <Img
                              src={category.image}
                              alt=""
                              fill
                              sizes="36px"
                              className="object-cover"
                            />
                          )}
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="font-medium">{category.name}</span>
                          <span className="max-w-64 truncate text-xs text-muted-foreground">
                            {category.description}
                          </span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-muted-foreground">
                      {category.slug}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">
                      {category.productCount}
                    </TableCell>
                    <TableCell>
                      {category.isActive ? (
                        <Badge>Shown</Badge>
                      ) : (
                        <Badge variant="outline">Hidden</Badge>
                      )}
                    </TableCell>
                    <TableCell className="pe-6 text-end">
                      <RowActions
                        label={category.name}
                        onEdit={() => openForm(category)}
                        confirmTitle={`Delete ${category.name}?`}
                        confirmDescription={
                          category.productCount > 0
                            ? `${pluralize(category.productCount, "product")} still use it, so it can’t be deleted yet. Move them to another category, or hide the category instead.`
                            : "It leaves the shop’s menus straight away. This can’t be undone."
                        }
                        confirmLabel="Delete category"
                        onDelete={() => remove(category)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CategoryFormSheet
        key={formKey}
        category={editing}
        open={formOpen}
        onOpenChange={setFormOpen}
      />
    </>
  );
}

function AdminCategories() {
  const { isAdmin } = useSession();
  if (!isAdmin) return <AdminSkeleton />;
  return <CategoriesPanel />;
}

export { AdminCategories };
