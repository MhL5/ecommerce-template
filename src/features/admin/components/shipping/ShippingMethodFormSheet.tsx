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
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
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
import { toast } from "@/components/ui/toast";
import { useShippingMethodActions } from "@/features/admin/hooks/use-catalog-settings";
import type { AdminShippingMethod } from "@/features/admin/types";
import {
  type FormErrors,
  type ShippingMethodFormValues,
  slugAfterNameChange,
  toShippingMethodFormValues,
  validateShippingMethodForm,
} from "@/features/admin/utils/catalog-settings-form";
import { toastError } from "@/features/admin/utils/errors";
import { ORPCError } from "@orpc/client";
import { useState } from "react";

function AddonField({
  name,
  label,
  prefix,
  suffix,
  inputMode = "decimal",
  value,
  error,
  description,
  onChange,
}: {
  name: keyof ShippingMethodFormValues;
  label: string;
  prefix?: string;
  suffix?: string;
  inputMode?: "decimal" | "numeric";
  value: string;
  error?: string;
  description?: string;
  onChange: (value: string) => void;
}) {
  const id = `shipping-${name}`;
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputGroup>
        {prefix && (
          <InputGroupAddon>
            <InputGroupText>{prefix}</InputGroupText>
          </InputGroupAddon>
        )}
        <InputGroupInput
          id={id}
          inputMode={inputMode}
          value={value}
          aria-invalid={!!error}
          onChange={(event) => onChange(event.target.value)}
        />
        {suffix && (
          <InputGroupAddon align="inline-end">
            <InputGroupText>{suffix}</InputGroupText>
          </InputGroupAddon>
        )}
      </InputGroup>
      {error ? (
        <FieldError>{error}</FieldError>
      ) : (
        description && <FieldDescription>{description}</FieldDescription>
      )}
    </Field>
  );
}

type ShippingMethodFormSheetProps = {
  /** The method being edited, or `null` to create one. */
  method: AdminShippingMethod | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Create / edit form. The parent mounts it with a `key` per open, so the
 * form state starts fresh each time.
 */
function ShippingMethodFormSheet({
  method,
  open,
  onOpenChange,
}: ShippingMethodFormSheetProps) {
  const [values, setValues] = useState(() =>
    toShippingMethodFormValues(method ?? undefined),
  );
  const [errors, setErrors] = useState<FormErrors<ShippingMethodFormValues>>(
    {},
  );
  const editing = method !== null;
  const { saveShippingMethod, isPending } = useShippingMethodActions();

  function set<K extends keyof ShippingMethodFormValues>(
    key: K,
    value: ShippingMethodFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }

  function setName(name: string) {
    // A new method's code follows its name until the admin edits it.
    setValues((previous) => ({
      ...previous,
      name,
      code: editing
        ? previous.code
        : slugAfterNameChange(previous.code, previous.name, name),
    }));
    setErrors((previous) => ({
      ...previous,
      name: undefined,
      code: undefined,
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

    const result = validateShippingMethodForm(values);
    if (!result.success) {
      setErrors(result.errors);
      focusFirstError();
      return;
    }

    try {
      const saved = await saveShippingMethod(result.data, method?.id);
      toast.add({
        type: "success",
        title: editing ? "Shipping Method updated" : "Shipping Method created",
        description: saved.name,
      });
      onOpenChange(false);
    } catch (error) {
      // On create, a conflict is a taken code and belongs next to the field.
      if (!editing && error instanceof ORPCError && error.code === "CONFLICT") {
        setErrors({ code: error.message });
        focusFirstError();
        return;
      }
      toastError(
        editing
          ? "Couldn’t update the Shipping Method"
          : "Couldn’t create the Shipping Method",
        error,
      );
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle>
            {editing ? "Edit Shipping Method" : "Add Shipping Method"}
          </SheetTitle>
          <SheetDescription>
            Changes apply to new orders straight away. Placed orders keep what
            they paid.
          </SheetDescription>
        </SheetHeader>
        <form
          noValidate
          onSubmit={onSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <ScrollArea className="min-h-0 flex-1">
            <FieldGroup className="gap-5 p-4">
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField
                  name="name"
                  idPrefix="shipping"
                  label="Name"
                  autoComplete="off"
                  value={values.name}
                  placeholder="Express"
                  onChange={(event) => setName(event.target.value)}
                  error={errors.name}
                />
                <TextField
                  name="code"
                  idPrefix="shipping"
                  label="Code"
                  autoComplete="off"
                  value={values.code}
                  readOnly={editing}
                  onChange={(event) =>
                    set("code", event.target.value.toLowerCase())
                  }
                  error={errors.code}
                  description={
                    editing
                      ? "Fixed once created."
                      : "A stable key; can’t change later."
                  }
                />
              </div>
              <TextField
                name="description"
                idPrefix="shipping"
                label="Description"
                value={values.description}
                placeholder="1–2 business days"
                onChange={(event) => set("description", event.target.value)}
                error={errors.description}
                description="Optional. Shown under the name at checkout."
              />

              <FieldSeparator>Price</FieldSeparator>

              <div className="grid gap-5 sm:grid-cols-2">
                <AddonField
                  name="price"
                  label="Price"
                  prefix="$"
                  value={values.price}
                  error={errors.price}
                  description="0 for free."
                  onChange={(value) => set("price", value)}
                />
                <AddonField
                  name="freeOverSubtotal"
                  label="Free over"
                  prefix="$"
                  value={values.freeOverSubtotal}
                  error={errors.freeOverSubtotal}
                  description="Optional. Free when the subtotal reaches this."
                  onChange={(value) => set("freeOverSubtotal", value)}
                />
              </div>

              <FieldSeparator>Delivery time</FieldSeparator>

              <div className="grid gap-5 sm:grid-cols-2">
                <AddonField
                  name="minDeliveryDays"
                  label="From"
                  suffix="days"
                  inputMode="numeric"
                  value={values.minDeliveryDays}
                  error={errors.minDeliveryDays}
                  description="Optional. Business days."
                  onChange={(value) => set("minDeliveryDays", value)}
                />
                <AddonField
                  name="maxDeliveryDays"
                  label="To"
                  suffix="days"
                  inputMode="numeric"
                  value={values.maxDeliveryDays}
                  error={errors.maxDeliveryDays}
                  description="Optional. Business days."
                  onChange={(value) => set("maxDeliveryDays", value)}
                />
              </div>
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor="shipping-active">Active</FieldLabel>
                  <FieldDescription>
                    Inactive methods aren’t offered at checkout.
                  </FieldDescription>
                </FieldContent>
                <Switch
                  id="shipping-active"
                  aria-label="Active"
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
                  : "Create method"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export { ShippingMethodFormSheet };
