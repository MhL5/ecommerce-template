"use client";

import { FieldDescription, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TextField } from "@/components/ui/text-field";
import {
  MoneyField,
  MoneyInput,
} from "@/features/admin/components/products/MoneyField";
import type {
  VariantFormErrors,
  VariantFormValues,
} from "@/features/admin/utils/product-form";
import type { VariantRow } from "@/features/admin/utils/variant-form";
import { pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";

type VariantsSectionProps = {
  rows: VariantRow[];
  /** False when the product is sold as its single Default Variant. */
  hasOptions: boolean;
  /** By combination key. */
  errors: Record<string, VariantFormErrors>;
  /** About the variants as a whole, e.g. none left active. */
  error?: string | undefined;
  onChange: (key: string, values: VariantFormValues) => void;
};

/** Price, compare-at price, stock and SKU for each Variant. */
function VariantsSection({
  rows,
  hasOptions,
  errors,
  error,
  onChange,
}: VariantsSectionProps) {
  if (!hasOptions) {
    const row = rows[0];
    if (!row) return null;
    const rowErrors = errors[row.key] ?? {};
    const set = (patch: Partial<VariantFormValues>) =>
      onChange(row.key, { ...row.draft, ...patch });
    return (
      <div className="grid gap-5 sm:grid-cols-2">
        <MoneyField
          id="product-price"
          label="Price"
          value={row.draft.price}
          error={rowErrors.price}
          onChange={(price) => set({ price })}
        />
        <MoneyField
          id="product-compareAtPrice"
          label="Compare-at price"
          value={row.draft.compareAtPrice}
          error={rowErrors.compareAtPrice}
          description="Optional. Set it to show the product on sale."
          onChange={(compareAtPrice) => set({ compareAtPrice })}
        />
        <TextField
          name="stock"
          idPrefix="product"
          label="Stock"
          inputMode="numeric"
          value={row.draft.stock}
          onChange={(event) => set({ stock: event.target.value })}
          error={rowErrors.stock}
          description="Units available. 0 marks it sold out."
        />
        <TextField
          name="sku"
          idPrefix="product"
          label="SKU"
          value={row.draft.sku}
          onChange={(event) => set({ sku: event.target.value })}
          error={rowErrors.sku}
          description="Optional. Unique across the shop."
        />
      </div>
    );
  }

  const active = rows.filter((row) => row.draft.isActive).length;
  return (
    <div className="flex flex-col gap-3">
      <FieldDescription>
        {pluralize(rows.length, "combination")}, {active} for sale. Switch one
        off to stop selling it; new combinations start with the first price.
      </FieldDescription>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="ps-3">Variant</TableHead>
              <TableHead className="min-w-28">Price</TableHead>
              <TableHead className="min-w-28">Compare-at</TableHead>
              <TableHead className="min-w-20">Stock</TableHead>
              <TableHead className="min-w-28">SKU</TableHead>
              <TableHead className="pe-3 text-end">For sale</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const rowErrors = errors[row.key] ?? {};
              const message = Object.values(rowErrors)[0];
              const set = (patch: Partial<VariantFormValues>) =>
                onChange(row.key, { ...row.draft, ...patch });
              return (
                <TableRow
                  key={row.key}
                  className={cn(!row.draft.isActive && "text-muted-foreground")}
                >
                  <TableCell className="ps-3 align-top font-medium whitespace-normal">
                    <span className="flex min-h-9 items-center">
                      {row.title}
                    </span>
                    {message && <FieldError>{message}</FieldError>}
                  </TableCell>
                  <TableCell className="align-top">
                    <MoneyInput
                      aria-label={`${row.title} price`}
                      aria-invalid={!!rowErrors.price}
                      value={row.draft.price}
                      onChange={(price) => set({ price })}
                    />
                  </TableCell>
                  <TableCell className="align-top">
                    <MoneyInput
                      aria-label={`${row.title} compare-at price`}
                      aria-invalid={!!rowErrors.compareAtPrice}
                      value={row.draft.compareAtPrice}
                      onChange={(compareAtPrice) => set({ compareAtPrice })}
                    />
                  </TableCell>
                  <TableCell className="align-top">
                    <Input
                      aria-label={`${row.title} stock`}
                      aria-invalid={!!rowErrors.stock}
                      inputMode="numeric"
                      value={row.draft.stock}
                      onChange={(event) => set({ stock: event.target.value })}
                    />
                  </TableCell>
                  <TableCell className="align-top">
                    <Input
                      aria-label={`${row.title} SKU`}
                      aria-invalid={!!rowErrors.sku}
                      value={row.draft.sku}
                      onChange={(event) => set({ sku: event.target.value })}
                    />
                  </TableCell>
                  <TableCell className="pe-3 text-end align-top">
                    <span className="flex min-h-9 items-center justify-end">
                      <Switch
                        aria-label={`Sell ${row.title}`}
                        checked={row.draft.isActive}
                        onCheckedChange={(isActive) => set({ isActive })}
                      />
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}

export { VariantsSection };
