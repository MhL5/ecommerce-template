"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Link } from "@/components/ui/link";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { AdminAttribute } from "@/features/admin/types";
import {
  type AttributeDraft,
  emptyAttributeDraft,
} from "@/features/admin/utils/attribute-form";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

type AttributesSectionProps = {
  /** Every shop-wide Attribute, to pick from. */
  attributes: AdminAttribute[];
  /** The Attributes set on this Product, in display order. */
  drafts: AttributeDraft[];
  /** By Attribute id. */
  errors: Record<string, string>;
  onChange: (drafts: AttributeDraft[]) => void;
};

function ValueInput({
  attribute,
  draft,
  error,
  onChange,
}: {
  attribute: AdminAttribute;
  draft: AttributeDraft;
  error: string | undefined;
  onChange: (draft: AttributeDraft) => void;
}) {
  const id = `product-attribute-${attribute.id}`;
  switch (attribute.type) {
    case "text":
      return (
        <InputGroup>
          <InputGroupInput
            id={id}
            value={draft.text}
            aria-invalid={!!error}
            onChange={(event) =>
              onChange({ ...draft, text: event.target.value })
            }
          />
        </InputGroup>
      );
    case "number":
      return (
        <InputGroup>
          <InputGroupInput
            id={id}
            inputMode="decimal"
            value={draft.number}
            aria-invalid={!!error}
            onChange={(event) =>
              onChange({ ...draft, number: event.target.value })
            }
          />
          {attribute.unit && (
            <InputGroupAddon align="inline-end">
              <InputGroupText>{attribute.unit}</InputGroupText>
            </InputGroupAddon>
          )}
        </InputGroup>
      );
    case "boolean":
      return (
        <div className="flex h-9 items-center gap-2">
          <Switch
            id={id}
            checked={draft.boolean}
            onCheckedChange={(checked) =>
              onChange({ ...draft, boolean: checked })
            }
          />
          <span className="text-sm text-muted-foreground">
            {draft.boolean ? "Yes" : "No"}
          </span>
        </div>
      );
    case "select": {
      const items = attribute.options.map((option) => ({
        value: option.id,
        label: option.value,
      }));
      return (
        <Select
          items={items}
          value={draft.optionIds[0] ?? null}
          onValueChange={(value) => {
            if (value) onChange({ ...draft, optionIds: [value as string] });
          }}
        >
          <SelectTrigger id={id} className="w-full" aria-invalid={!!error}>
            <SelectValue placeholder="Choose a value" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      );
    }
    case "multiselect":
      return (
        <FieldGroup
          data-slot="checkbox-group"
          className="flex-row flex-wrap gap-x-4 gap-y-2 pt-1"
        >
          {attribute.options.map((option) => {
            const optionId = `${id}-${option.id}`;
            return (
              <Field
                key={option.id}
                orientation="horizontal"
                className="w-auto"
              >
                <Checkbox
                  id={optionId}
                  aria-invalid={!!error}
                  checked={draft.optionIds.includes(option.id)}
                  onCheckedChange={(checked) =>
                    onChange({
                      ...draft,
                      optionIds: checked
                        ? [...draft.optionIds, option.id]
                        : draft.optionIds.filter(
                            (entry) => entry !== option.id,
                          ),
                    })
                  }
                />
                <FieldLabel htmlFor={optionId} className="font-normal">
                  {option.value}
                </FieldLabel>
              </Field>
            );
          })}
        </FieldGroup>
      );
  }
}

/**
 * The Product's Attribute values (Material, Weight, …). Attributes are
 * defined on the Attributes page; here the admin picks them and fills in a
 * value of the right type. They show on the product page's Specifications
 * tab, and filterable ones become listing filters.
 */
function AttributesSection({
  attributes,
  drafts,
  errors,
  onChange,
}: AttributesSectionProps) {
  const byId = new Map(
    attributes.map((attribute) => [attribute.id, attribute]),
  );
  const picked = new Set(drafts.map((draft) => draft.attributeId));
  const available = attributes
    .filter((attribute) => !picked.has(attribute.id))
    .map((attribute) => ({ value: attribute.id, label: attribute.name }));

  return (
    <FieldSet className="gap-4">
      <FieldDescription>
        Facts such as Material or Weight, shown under Specifications.{" "}
        <Link href="/admin/attributes" className="underline underline-offset-4">
          Manage attributes
        </Link>
      </FieldDescription>

      {drafts.map((draft) => {
        const attribute = byId.get(draft.attributeId);
        if (!attribute) return null;
        const error = errors[attribute.id];
        return (
          <div key={attribute.id} className="flex items-start gap-2">
            <Field data-invalid={!!error} className="flex-1">
              <FieldLabel htmlFor={`product-attribute-${attribute.id}`}>
                {attribute.name}
                {attribute.unit && (
                  <span className="font-normal text-muted-foreground">
                    ({attribute.unit})
                  </span>
                )}
              </FieldLabel>
              <ValueInput
                attribute={attribute}
                draft={draft}
                error={error}
                onChange={(next) =>
                  onChange(
                    drafts.map((entry) =>
                      entry.attributeId === attribute.id ? next : entry,
                    ),
                  )
                }
              />
              {error && <FieldError>{error}</FieldError>}
            </Field>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="mt-6"
              aria-label={`Remove ${attribute.name}`}
              onClick={() =>
                onChange(
                  drafts.filter((entry) => entry.attributeId !== attribute.id),
                )
              }
            >
              <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
            </Button>
          </div>
        );
      })}

      {available.length > 0 ? (
        <Field className="sm:max-w-64">
          <Select
            items={available}
            value={null}
            onValueChange={(value) => {
              if (value)
                onChange([...drafts, emptyAttributeDraft(value as string)]);
            }}
          >
            <SelectTrigger aria-label="Add attribute" className="w-full">
              <SelectValue placeholder="Add attribute…" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {available.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      ) : (
        attributes.length === 0 && (
          <FieldDescription>No attributes defined yet.</FieldDescription>
        )
      )}
    </FieldSet>
  );
}

export { AttributesSection };
