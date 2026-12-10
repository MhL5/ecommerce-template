"use client";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { ScrollArea } from "@/components/ui/scroll-area";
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
import { useBrandActions } from "@/features/admin/hooks/use-catalog-settings";
import type { AdminBrand } from "@/features/admin/types";
import {
  type BrandFormValues,
  type FormErrors,
  slugAfterNameChange,
  toBrandFormValues,
  validateBrandForm,
} from "@/features/admin/utils/catalog-settings-form";
import { toastError } from "@/features/admin/utils/errors";
import { IMAGE_URL_HINT } from "@/features/admin/utils/image-url";
import { ORPCError } from "@orpc/client";
import { useState } from "react";

type BrandFormSheetProps = {
  /** The brand being edited, or `null` to create one. */
  brand: AdminBrand | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Create / edit form. The parent mounts it with a `key` per open, so the
 * form state starts fresh each time.
 */
function BrandFormSheet({ brand, open, onOpenChange }: BrandFormSheetProps) {
  const [values, setValues] = useState(() =>
    toBrandFormValues(brand ?? undefined),
  );
  const [errors, setErrors] = useState<FormErrors<BrandFormValues>>({});
  const editing = brand !== null;
  const { saveBrand, isPending } = useBrandActions();

  function set<K extends keyof BrandFormValues>(
    key: K,
    value: BrandFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }

  function setName(name: string) {
    // A new brand's slug follows its name until the admin edits it.
    setValues((previous) => ({
      ...previous,
      name,
      slug: editing
        ? previous.slug
        : slugAfterNameChange(previous.slug, previous.name, name),
    }));
    setErrors((previous) => ({
      ...previous,
      name: undefined,
      slug: undefined,
    }));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    const form = event.currentTarget;
    const focusFirstError = () =>
      requestAnimationFrame(() =>
        form.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(),
      );

    const result = validateBrandForm(values);
    if (!result.success) {
      setErrors(result.errors);
      focusFirstError();
      return;
    }

    try {
      const saved = await saveBrand(result.data, brand?.id);
      toast.add({
        type: "success",
        title: editing ? "Brand updated" : "Brand created",
        description: saved.name,
      });
      onOpenChange(false);
    } catch (error) {
      // A taken slug belongs next to the field, not in a toast.
      if (error instanceof ORPCError && error.code === "CONFLICT") {
        setErrors({ slug: error.message });
        focusFirstError();
        return;
      }
      toastError(
        editing ? "Couldn’t update the brand" : "Couldn’t create the brand",
        error,
      );
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle>{editing ? "Edit brand" : "Add brand"}</SheetTitle>
          <SheetDescription>
            Brands are shown on products and used as a shop filter.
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
                idPrefix="brand"
                label="Name"
                autoComplete="off"
                value={values.name}
                onChange={(event) => setName(event.target.value)}
                error={errors.name}
              />
              <TextField
                name="slug"
                idPrefix="brand"
                label="Slug"
                autoComplete="off"
                value={values.slug}
                onChange={(event) =>
                  set("slug", event.target.value.toLowerCase())
                }
                error={errors.slug}
                description={
                  editing
                    ? "A unique key for the brand."
                    : "A unique key for the brand. Made from the name; edit if you like."
                }
              />
              <Field data-invalid={!!errors.description}>
                <FieldLabel htmlFor="brand-description">Description</FieldLabel>
                <Textarea
                  id="brand-description"
                  rows={3}
                  value={values.description}
                  aria-invalid={!!errors.description}
                  onChange={(event) => set("description", event.target.value)}
                />
                {errors.description ? (
                  <FieldError>{errors.description}</FieldError>
                ) : (
                  <FieldDescription>Optional.</FieldDescription>
                )}
              </Field>
              <TextField
                name="logo"
                idPrefix="brand"
                label="Logo URL"
                type="url"
                autoComplete="off"
                value={values.logo}
                onChange={(event) => set("logo", event.target.value)}
                error={errors.logo}
                description={`Optional. ${IMAGE_URL_HINT}.`}
              />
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
            <Button type="submit" disabled={isPending}>
              {isPending
                ? "Saving…"
                : editing
                  ? "Save changes"
                  : "Create brand"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export { BrandFormSheet };
