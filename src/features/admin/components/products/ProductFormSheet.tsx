"use client";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { TextField } from "@/components/ui/text-field";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { AttributesSection } from "@/features/admin/components/products/AttributesSection";
import {
  type ImageDraft,
  ImagesSection,
} from "@/features/admin/components/products/ImagesSection";
import { OptionsSection } from "@/features/admin/components/products/OptionsSection";
import { VariantsSection } from "@/features/admin/components/products/VariantsSection";
import {
  useCategories,
  useProductActions,
} from "@/features/admin/hooks/use-admin";
import { useAdminAttributes } from "@/features/admin/hooks/use-attributes";
import type { AdminProduct } from "@/features/admin/types";
import {
  toAttributeDrafts,
  validateAttributeDrafts,
} from "@/features/admin/utils/attribute-form";
import { toastError } from "@/features/admin/utils/errors";
import {
  type ProductFormErrors,
  type ProductFormValues,
  toFormValues,
  validateProductForm,
} from "@/features/admin/utils/product-form";
import {
  type VariantSetupErrors,
  resolveOptions,
  toVariantSetupDraft,
  validateVariantSetup,
  variantRows,
} from "@/features/admin/utils/variant-form";
import type { CategoryId } from "@/features/products/types";
import { useState } from "react";

type ProductFormSheetProps = {
  /** The product being edited, or `null` to create a new one. */
  product: AdminProduct | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Create / edit form. The parent mounts it with a `key` per product, so the
 * form state starts fresh for each one.
 */
function ProductFormSheet({
  product,
  open,
  onOpenChange,
}: ProductFormSheetProps) {
  const [values, setValues] = useState(() =>
    toFormValues(product ?? undefined),
  );
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [setup, setSetup] = useState(() =>
    toVariantSetupDraft(product ?? undefined),
  );
  const [setupErrors, setSetupErrors] = useState<VariantSetupErrors>({
    options: {},
    variants: {},
  });
  const [attributeDrafts, setAttributeDrafts] = useState(() =>
    toAttributeDrafts(product?.attributeValues),
  );
  const [attributeErrors, setAttributeErrors] = useState<
    Record<string, string>
  >({});
  const { attributes, hydrated: attributesLoaded } = useAdminAttributes();
  const saved = product?.variantSetup.options ?? [];
  const options = resolveOptions(setup.options, saved);
  const rows = variantRows(options, setup.variants);
  const editing = product !== null;
  const { createProduct, updateProduct } = useProductActions();
  const [saving, setSaving] = useState(false);
  const [images, setImages] = useState<ImageDraft[]>(
    () => product?.gallery ?? [],
  );
  const [imagesBusy, setImagesBusy] = useState(false);
  const categoryItems = useCategories().map((category) => ({
    value: category.id,
    label: category.name,
  }));

  function set<K extends keyof ProductFormValues>(
    key: K,
    value: ProductFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const result = validateProductForm(values);
    const variants = validateVariantSetup(options, setup.variants);
    setSetupErrors(
      variants.success ? { options: {}, variants: {} } : variants.errors,
    );
    const attributeValues = validateAttributeDrafts(
      attributeDrafts,
      attributes,
    );
    setAttributeErrors(attributeValues.success ? {} : attributeValues.errors);
    if (!result.success || !variants.success || !attributeValues.success) {
      if (!result.success) setErrors(result.errors);
      const form = event.currentTarget;
      requestAnimationFrame(() =>
        form.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(),
      );
      return;
    }

    // Until the Attributes have loaded, leave the Product's values untouched.
    const attributeFields = attributesLoaded
      ? { attributes: attributeValues.data }
      : {};

    setSaving(true);
    try {
      if (product) {
        await updateProduct({
          id: product.id,
          ...result.data,
          ...variants.data,
          ...attributeFields,
        });
        toast.add({
          type: "success",
          title: "Product updated",
          description: result.data.name,
        });
      } else {
        const created = await createProduct({
          ...result.data,
          ...variants.data,
          ...attributeFields,
          images: images.flatMap((image) =>
            image.key ? [{ key: image.key, alt: image.alt }] : [],
          ),
        });
        toast.add({
          type: "success",
          title: "Product created",
          description: `${created.name} is now live in the shop.`,
        });
      }
      onOpenChange(false);
    } catch (error) {
      toastError(
        product ? "Couldn’t update the product" : "Couldn’t create the product",
        error,
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-3xl">
        <SheetHeader className="border-b">
          <SheetTitle>{editing ? "Edit product" : "Add product"}</SheetTitle>
          <SheetDescription>
            {editing
              ? "Changes apply to the shop straight away."
              : "New products appear in the shop straight away."}
          </SheetDescription>
        </SheetHeader>
        <form
          noValidate
          onSubmit={onSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <ScrollArea className="min-h-0 flex-1">
            <FieldGroup className="gap-5 p-4">
              <TextField
                name="name"
                idPrefix="product"
                label="Name"
                value={values.name}
                onChange={(event) => set("name", event.target.value)}
                error={errors.name}
                description={
                  editing
                    ? "The product URL stays the same if you rename it."
                    : undefined
                }
              />
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField
                  name="brand"
                  idPrefix="product"
                  label="Brand"
                  value={values.brand}
                  onChange={(event) => set("brand", event.target.value)}
                  error={errors.brand}
                />
                <Field data-invalid={!!errors.categoryId}>
                  <FieldLabel htmlFor="product-category">Category</FieldLabel>
                  <Select
                    items={categoryItems}
                    value={values.categoryId || null}
                    onValueChange={(value) => {
                      if (value) set("categoryId", value as CategoryId);
                    }}
                  >
                    <SelectTrigger
                      id="product-category"
                      className="w-full"
                      aria-invalid={!!errors.categoryId}
                    >
                      <SelectValue placeholder="Choose a category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {categoryItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  {errors.categoryId && (
                    <FieldError>{errors.categoryId}</FieldError>
                  )}
                </Field>
              </div>

              <FieldSeparator>Images</FieldSeparator>

              <ImagesSection
                productId={product?.id ?? null}
                productName={values.name}
                images={images}
                onChange={setImages}
                onBusyChange={setImagesBusy}
              />

              <FieldSeparator>Options</FieldSeparator>

              <OptionsSection
                options={setup.options}
                errors={setupErrors.options}
                onChange={(next) => {
                  setSetup((current) => ({ ...current, options: next }));
                  setSetupErrors((current) => ({
                    ...current,
                    options: {},
                    general: undefined,
                  }));
                }}
              />

              <FieldSeparator>
                {options.length > 0 ? "Variants" : "Pricing & stock"}
              </FieldSeparator>

              <VariantsSection
                rows={rows}
                hasOptions={options.length > 0}
                errors={setupErrors.variants}
                error={setupErrors.general}
                onChange={(key, draft) => {
                  setSetup((current) => ({
                    ...current,
                    variants: { ...current.variants, [key]: draft },
                  }));
                  setSetupErrors((current) => ({
                    ...current,
                    variants: Object.fromEntries(
                      Object.entries(current.variants).filter(
                        ([entry]) => entry !== key,
                      ),
                    ),
                    general: undefined,
                  }));
                }}
              />

              <FieldSeparator>Attributes</FieldSeparator>

              <AttributesSection
                attributes={attributes}
                drafts={attributeDrafts}
                errors={attributeErrors}
                onChange={(next) => {
                  setAttributeDrafts(next);
                  setAttributeErrors({});
                }}
              />

              <FieldSeparator>Details</FieldSeparator>

              <Field data-invalid={!!errors.description}>
                <FieldLabel htmlFor="product-description">
                  Description
                </FieldLabel>
                <Textarea
                  id="product-description"
                  rows={4}
                  value={values.description}
                  aria-invalid={!!errors.description}
                  onChange={(event) => set("description", event.target.value)}
                />
                {errors.description && (
                  <FieldError>{errors.description}</FieldError>
                )}
              </Field>
              <Field>
                <FieldLabel htmlFor="product-highlights">Highlights</FieldLabel>
                <Textarea
                  id="product-highlights"
                  rows={3}
                  value={values.highlights}
                  placeholder={"Water resistant to 50 m\n7-day battery life"}
                  onChange={(event) => set("highlights", event.target.value)}
                />
                <FieldDescription>One per line.</FieldDescription>
              </Field>
              <TextField
                name="tags"
                idPrefix="product"
                label="Tags"
                value={values.tags}
                placeholder="audio, wireless"
                onChange={(event) => set("tags", event.target.value)}
                description="Comma-separated. Used by search and related products."
              />
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor="product-featured">Featured</FieldLabel>
                  <FieldDescription>
                    Shown on the home page and first in “Featured” sorting.
                  </FieldDescription>
                </FieldContent>
                <Switch
                  id="product-featured"
                  aria-label="Featured"
                  checked={values.featured}
                  onCheckedChange={(checked) => set("featured", checked)}
                />
              </Field>
            </FieldGroup>
          </ScrollArea>
          <SheetFooter className="flex-row justify-end border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving || imagesBusy}>
              {saving ? "Saving…" : editing ? "Save changes" : "Create product"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export { ProductFormSheet };
