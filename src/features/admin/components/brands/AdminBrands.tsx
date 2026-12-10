"use client";

import { Img } from "@/components/ui/Img";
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
import { RowActions } from "@/features/admin/components/RowActions";
import { BrandFormSheet } from "@/features/admin/components/brands/BrandFormSheet";
import {
  useAdminBrands,
  useBrandActions,
} from "@/features/admin/hooks/use-catalog-settings";
import type { AdminBrand } from "@/features/admin/types";
import { toastError } from "@/features/admin/utils/errors";
import { useSession } from "@/features/auth/hooks/use-session";
import { pluralize } from "@/lib/format";
import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";

function BrandsPanel() {
  const { brands, hydrated } = useAdminBrands();
  const { deleteBrand } = useBrandActions();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminBrand | null>(null);
  // Bumped on every open so the form starts fresh each time.
  const [formKey, setFormKey] = useState(0);

  if (!hydrated) return <AdminSkeleton />;

  function openForm(brand: AdminBrand | null) {
    setEditing(brand);
    setFormKey((key) => key + 1);
    setFormOpen(true);
  }

  async function remove(brand: AdminBrand) {
    try {
      await deleteBrand(brand.id);
      toast.add({ title: "Brand deleted", description: brand.name });
      return true;
    } catch (error) {
      toastError("Couldn’t delete the brand", error);
      return false;
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Brands"
        description="Who makes the products the shop sells."
        actions={
          <Button onClick={() => openForm(null)}>
            <HugeiconsIcon
              icon={Add01Icon}
              strokeWidth={2}
              data-icon="inline-start"
            />
            Add brand
          </Button>
        }
      />

      <Card className="gap-0 pb-0">
        <CardHeader className="border-b pb-4">
          <CardTitle>{pluralize(brands.length, "brand")}</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {brands.length === 0 ? (
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyTitle>No brands</EmptyTitle>
                <EmptyDescription>
                  Add one, or type a new brand on a product.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => openForm(null)}>Add brand</Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="ps-6">Brand</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead className="text-end">Products</TableHead>
                  <TableHead className="pe-6">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {brands.map((brand) => (
                  <TableRow key={brand.id}>
                    <TableCell className="ps-6">
                      <span className="flex items-center gap-3">
                        <span className="relative size-9 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-foreground/10">
                          {brand.logo && (
                            <Img
                              src={brand.logo}
                              alt=""
                              fill
                              sizes="36px"
                              className="object-cover"
                            />
                          )}
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="font-medium">{brand.name}</span>
                          <span className="max-w-64 truncate text-xs text-muted-foreground">
                            {brand.description}
                          </span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-muted-foreground">
                      {brand.slug}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">
                      {brand.productCount}
                    </TableCell>
                    <TableCell className="pe-6 text-end">
                      <RowActions
                        label={brand.name}
                        onEdit={() => openForm(brand)}
                        confirmTitle={`Delete ${brand.name}?`}
                        confirmDescription={
                          brand.productCount > 0
                            ? `${pluralize(brand.productCount, "product")} still use it, so it can’t be deleted yet. Change their brand first.`
                            : "This can’t be undone."
                        }
                        confirmLabel="Delete brand"
                        onDelete={() => remove(brand)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <BrandFormSheet
        key={formKey}
        brand={editing}
        open={formOpen}
        onOpenChange={setFormOpen}
      />
    </>
  );
}

function AdminBrands() {
  const { isAdmin } = useSession();
  if (!isAdmin) return <AdminSkeleton />;
  return <BrandsPanel />;
}

export { AdminBrands };
