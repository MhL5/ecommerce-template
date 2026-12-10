"use client";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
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
import { toast } from "@/components/ui/toast";
import { useAttributeActions } from "@/features/admin/hooks/use-attributes";
import type { AdminAttribute, AttributeType } from "@/features/admin/types";
import {
  type AttributeFormErrors,
  type AttributeFormValues,
  newKey,
  toAttributeFormValues,
  validateAttributeForm,
} from "@/features/admin/utils/attribute-form";
import {
  ATTRIBUTE_TYPES,
  hasOptions,
} from "@/features/admin/utils/attribute-values";
import { toastError } from "@/features/admin/utils/errors";
import { pluralize } from "@/lib/format";
import { Cancel01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { ORPCError } from "@orpc/client";
import { useState } from "react";

const typeDescriptions: Record<AttributeType, string> = {
  text: "Free text, such as “Hand wash only”.",
  number: "A number with an optional unit, such as 254 g.",
  boolean: "Yes or no, such as Waterproof.",
  select: "One value from a list, such as Material: Wool.",
  multiselect: "Several values from a list, such as Features: GPS, NFC.",
};

/** While Products use it, the type can only widen from select to multiselect. */
function allowedTypes(attribute: AdminAttribute | null) {
  if (!attribute || attribute.productCount === 0) return ATTRIBUTE_TYPES;
  return ATTRIBUTE_TYPES.filter(
    (type) =>
      type.value === attribute.type ||
      (attribute.type === "select" && type.value === "multiselect"),
  );
}

type AttributeFormSheetProps = {
  /** The Attribute being edited, or `null` to create a new one. */
  attribute: AdminAttribute | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Create / edit form. The parent mounts it with a `key` per Attribute, so
 * the form state starts fresh for each one.
 */
function AttributeFormSheet({
  attribute,
  open,
  onOpenChange,
}: AttributeFormSheetProps) {
  const [values, setValues] = useState(() =>
    toAttributeFormValues(attribute ?? undefined),
  );
  const [errors, setErrors] = useState<AttributeFormErrors>({});
  // The option input to focus after "Add value" or Enter.
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const editing = attribute !== null;
  const { saveAttribute, isPending } = useAttributeActions();
  const typeItems = allowedTypes(attribute);
  const usage = new Map(
    attribute?.options.map((option) => [option.id, option.productCount]) ?? [],
  );

  function set<K extends keyof AttributeFormValues>(
    key: K,
    value: AttributeFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({
      ...previous,
      [key]: undefined,
      ...(key === "options" ? { option: undefined } : {}),
    }));
  }

  function addOption(after?: string) {
    const option = { key: newKey(), value: "" };
    const index = after
      ? values.options.findIndex((entry) => entry.key === after) + 1
      : values.options.length;
    set("options", values.options.toSpliced(index, 0, option));
    setFocusKey(option.key);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    const form = event.currentTarget;
    const focusFirstError = () =>
      requestAnimationFrame(() =>
        form.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(),
      );

    const result = validateAttributeForm(values);
    if (!result.success) {
      setErrors(result.errors);
      focusFirstError();
      return;
    }

    try {
      const saved = await saveAttribute({
        ...result.data,
        ...(attribute ? { id: attribute.id } : {}),
      });
      toast.add({
        type: "success",
        title: editing ? "Attribute updated" : "Attribute created",
        description: saved.name,
      });
      onOpenChange(false);
    } catch (error) {
      // A taken name belongs next to the field; other conflicts in a toast.
      if (
        error instanceof ORPCError &&
        error.code === "CONFLICT" &&
        error.message.endsWith("already exists")
      ) {
        setErrors({ name: error.message });
        focusFirstError();
        return;
      }
      toastError(
        editing
          ? "Couldn’t update the attribute"
          : "Couldn’t create the attribute",
        error,
      );
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle>
            {editing ? "Edit attribute" : "Add attribute"}
          </SheetTitle>
          <SheetDescription>
            Attributes are shared by every product; set their values in the
            product form.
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
                idPrefix="attribute"
                label="Name"
                placeholder="Material"
                autoComplete="off"
                value={values.name}
                onChange={(event) => set("name", event.target.value)}
                error={errors.name}
                description={
                  editing
                    ? "Filter links keep working if you rename it."
                    : undefined
                }
              />
              <Field>
                <FieldLabel htmlFor="attribute-type">Type</FieldLabel>
                <Select
                  items={typeItems}
                  value={values.type}
                  disabled={typeItems.length === 1}
                  onValueChange={(value) => {
                    if (value) set("type", value as AttributeType);
                  }}
                >
                  <SelectTrigger id="attribute-type" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {typeItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <FieldDescription>
                  {attribute && attribute.productCount > 0
                    ? `Set on ${pluralize(attribute.productCount, "product")}, so the type can’t change${attribute.type === "select" ? " (except to “Choose several”)" : ""}.`
                    : typeDescriptions[values.type]}
                </FieldDescription>
              </Field>

              {values.type === "number" && (
                <TextField
                  name="unit"
                  idPrefix="attribute"
                  label="Unit"
                  placeholder="g"
                  autoComplete="off"
                  value={values.unit}
                  onChange={(event) => set("unit", event.target.value)}
                  error={errors.unit}
                  description="Optional. Shown after the number, e.g. g, cm, mAh."
                />
              )}

              {hasOptions(values.type) && (
                <FieldSet className="gap-3">
                  <Field data-invalid={!!errors.options}>
                    <FieldLabel>Values</FieldLabel>
                    <div className="flex flex-col gap-2">
                      {values.options.map((option) => {
                        const error = errors.option?.[option.key];
                        const used = option.id
                          ? (usage.get(option.id) ?? 0)
                          : 0;
                        return (
                          <div key={option.key} className="flex flex-col gap-1">
                            <InputGroup>
                              <InputGroupInput
                                aria-label="Value"
                                placeholder="Wool"
                                autoFocus={focusKey === option.key}
                                value={option.value}
                                aria-invalid={!!error}
                                onChange={(event) => {
                                  const text = event.target.value;
                                  set(
                                    "options",
                                    values.options.map((entry) =>
                                      entry.key === option.key
                                        ? { ...entry, value: text }
                                        : entry,
                                    ),
                                  );
                                }}
                                onKeyDown={(event) => {
                                  // Enter adds the next value instead of saving.
                                  if (event.key !== "Enter") return;
                                  event.preventDefault();
                                  addOption(option.key);
                                }}
                              />
                              <InputGroupAddon align="inline-end">
                                {used > 0 && (
                                  <span className="text-xs text-muted-foreground">
                                    {pluralize(used, "product")}
                                  </span>
                                )}
                                <InputGroupButton
                                  size="icon-xs"
                                  disabled={used > 0}
                                  title={
                                    used > 0
                                      ? "Products use this value, so it can’t be removed"
                                      : undefined
                                  }
                                  aria-label={`Remove ${option.value.trim() || "value"}`}
                                  onClick={() =>
                                    set(
                                      "options",
                                      values.options.filter(
                                        (entry) => entry.key !== option.key,
                                      ),
                                    )
                                  }
                                >
                                  <HugeiconsIcon
                                    icon={Cancel01Icon}
                                    strokeWidth={2}
                                  />
                                </InputGroupButton>
                              </InputGroupAddon>
                            </InputGroup>
                            {error && <FieldError>{error}</FieldError>}
                          </div>
                        );
                      })}
                    </div>
                    {errors.options && (
                      <FieldError>{errors.options}</FieldError>
                    )}
                  </Field>
                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => addOption()}
                    >
                      <HugeiconsIcon
                        icon={PlusSignIcon}
                        strokeWidth={2}
                        data-icon="inline-start"
                      />
                      Add value
                    </Button>
                  </div>
                </FieldSet>
              )}

              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor="attribute-filterable">
                    Show as a filter
                  </FieldLabel>
                  <FieldDescription>
                    Shoppers can filter the product listing by it.
                  </FieldDescription>
                </FieldContent>
                <Switch
                  id="attribute-filterable"
                  aria-label="Show as a filter"
                  checked={values.isFilterable}
                  onCheckedChange={(checked) => set("isFilterable", checked)}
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
                  : "Create attribute"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export { AttributeFormSheet };
