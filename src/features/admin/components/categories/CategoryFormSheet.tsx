"use client";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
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
import { Switch } from "@/components/ui/switch";
import { TextField } from "@/components/ui/text-field";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useCategoryActions } from "@/features/admin/hooks/use-catalog-settings";
import type { AdminCategory } from "@/features/admin/types";
import {
  type CategoryFormValues,
  type FormErrors,
  slugAfterNameChange,
  toCategoryFormValues,
  validateCategoryForm,
} from "@/features/admin/utils/catalog-settings-form";
import { toastError } from "@/features/admin/utils/errors";
import { IMAGE_URL_HINT } from "@/features/admin/utils/image-url";
import { ORPCError } from "@orpc/client";
import { useState } from "react";

type CategoryFormSheetProps = {
  /** The category being edited, or `null` to create one. */
  category: AdminCategory | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Create / edit form. The parent mounts it with a `key` per open, so the
 * form state starts fresh each time.
 */
function CategoryFormSheet({
  category,
  open,
  onOpenChange,
}: CategoryFormSheetProps) {
  const [values, setValues] = useState(() =>
    toCategoryFormValues(category ?? undefined),
  );
  const [errors, setErrors] = useState<FormErrors<CategoryFormValues>>({});
  const editing = category !== null;
  const { saveCategory, isPending } = useCategoryActions();

  function set<K extends keyof CategoryFormValues>(
    key: K,
    value: CategoryFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }

  function setName(name: string) {
    // A new category's slug follows its name until the admin edits it.
    // An existing one keeps its slug so shop links don't break.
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

    const result = validateCategoryForm(values);
    if (!result.success) {
      setErrors(result.errors);
      focusFirstError();
      return;
    }

    try {
      const saved = await saveCategory(result.data, category?.id);
      toast.add({
        type: "success",
        title: editing ? "Category updated" : "Category created",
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
        editing
          ? "Couldn’t update the category"
          : "Couldn’t create the category",
        error,
      );
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle>{editing ? "Edit category" : "Add category"}</SheetTitle>
          <SheetDescription>
            Categories group products in the shop’s menus and filters.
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
                idPrefix="category"
                label="Name"
                autoComplete="off"
                value={values.name}
                onChange={(event) => setName(event.target.value)}
                error={errors.name}
              />
              <TextField
                name="slug"
                idPrefix="category"
                label="Slug"
                autoComplete="off"
                value={values.slug}
                onChange={(event) =>
                  set("slug", event.target.value.toLowerCase())
                }
                error={errors.slug}
                description={
                  editing
                    ? "Used in shop links. Changing it breaks old links."
                    : "Used in shop links. Made from the name; edit if you like."
                }
              />
              <Field data-invalid={!!errors.description}>
                <FieldLabel htmlFor="category-description">
                  Description
                </FieldLabel>
                <Textarea
                  id="category-description"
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
                name="image"
                idPrefix="category"
                label="Image URL"
                type="url"
                autoComplete="off"
                value={values.image}
                onChange={(event) => set("image", event.target.value)}
                error={errors.image}
                description={`Optional. ${IMAGE_URL_HINT}. Shown on the home page tiles.`}
              />
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor="category-active">
                    Show in shop
                  </FieldLabel>
                  <FieldDescription>
                    Hidden categories leave the menus and home page; their
                    products stay on sale.
                  </FieldDescription>
                </FieldContent>
                <Switch
                  id="category-active"
                  aria-label="Show in shop"
                  checked={values.isActive}
                  onCheckedChange={(checked) => set("isActive", checked)}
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
            <Button type="submit" disabled={isPending}>
              {isPending
                ? "Saving…"
                : editing
                  ? "Save changes"
                  : "Create category"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export { CategoryFormSheet };
