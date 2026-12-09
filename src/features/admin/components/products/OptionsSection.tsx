"use client";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { TextField } from "@/components/ui/text-field";
import {
  type OptionDraft,
  type OptionErrors,
  newKey,
} from "@/features/admin/utils/variant-form";
import { MAX_OPTIONS } from "@/features/admin/utils/variants";
import {
  Cancel01Icon,
  Delete02Icon,
  PlusSignIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";

type OptionsSectionProps = {
  options: OptionDraft[];
  /** By option key. */
  errors: Record<string, OptionErrors>;
  onChange: (options: OptionDraft[]) => void;
};

/**
 * The Product's Options (Color, Size, …) and their values. Every combination
 * of values becomes a Variant in the section below. Renaming keeps a value's
 * Variants; removing one deactivates them.
 */
function OptionsSection({ options, errors, onChange }: OptionsSectionProps) {
  // The value input to focus after "Add value" or Enter.
  const [focusKey, setFocusKey] = useState<string | null>(null);

  function update(key: string, change: (option: OptionDraft) => OptionDraft) {
    onChange(
      options.map((option) => (option.key === key ? change(option) : option)),
    );
  }

  function addValue(optionKey: string, after?: string) {
    const value = { key: newKey(), value: "" };
    update(optionKey, (option) => {
      const index = after
        ? option.values.findIndex((entry) => entry.key === after) + 1
        : option.values.length;
      return { ...option, values: option.values.toSpliced(index, 0, value) };
    });
    setFocusKey(value.key);
  }

  function addOption() {
    const option = {
      key: newKey(),
      name: "",
      values: [{ key: newKey(), value: "" }],
    };
    onChange([...options, option]);
    setFocusKey(`option-${option.key}`);
  }

  return (
    <FieldSet className="gap-4">
      <FieldDescription>
        Add options such as Color or Size. Every combination of their values
        becomes a variant with its own SKU, price and stock. Without options the
        product is sold as a single variant.
      </FieldDescription>

      {options.map((option, index) => {
        const optionErrors = errors[option.key] ?? {};
        const label = option.name.trim() || `option ${index + 1}`;
        return (
          <div
            key={option.key}
            className="flex flex-col gap-3 rounded-lg border p-3"
          >
            <div className="flex items-start gap-2">
              <TextField
                name={`option-${option.key}`}
                idPrefix="product"
                label="Option name"
                placeholder="Color"
                className="flex-1"
                autoFocus={focusKey === `option-${option.key}`}
                value={option.name}
                error={optionErrors.name}
                onChange={(event) => {
                  const name = event.target.value;
                  update(option.key, (current) => ({ ...current, name }));
                }}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="mt-6"
                aria-label={`Remove ${label}`}
                onClick={() =>
                  onChange(options.filter((entry) => entry.key !== option.key))
                }
              >
                <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
              </Button>
            </div>

            <Field data-invalid={!!optionErrors.values}>
              <FieldLabel>Values</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {option.values.map((value) => {
                  const error = optionErrors.value?.[value.key];
                  return (
                    <InputGroup key={value.key} className="w-36">
                      <InputGroupInput
                        aria-label={`${label} value`}
                        placeholder="Red"
                        autoFocus={focusKey === value.key}
                        value={value.value}
                        aria-invalid={!!error}
                        title={error}
                        onChange={(event) => {
                          const text = event.target.value;
                          update(option.key, (current) => ({
                            ...current,
                            values: current.values.map((entry) =>
                              entry.key === value.key
                                ? { ...entry, value: text }
                                : entry,
                            ),
                          }));
                        }}
                        onKeyDown={(event) => {
                          // Enter adds the next value instead of saving.
                          if (event.key !== "Enter") return;
                          event.preventDefault();
                          addValue(option.key, value.key);
                        }}
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupButton
                          size="icon-xs"
                          aria-label={`Remove ${value.value.trim() || "value"}`}
                          onClick={() =>
                            update(option.key, (current) => ({
                              ...current,
                              values: current.values.filter(
                                (entry) => entry.key !== value.key,
                              ),
                            }))
                          }
                        >
                          <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
                        </InputGroupButton>
                      </InputGroupAddon>
                    </InputGroup>
                  );
                })}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => addValue(option.key)}
                >
                  <HugeiconsIcon
                    icon={PlusSignIcon}
                    strokeWidth={2}
                    data-icon="inline-start"
                  />
                  Add value
                </Button>
              </div>
              {optionErrors.values && (
                <FieldError>{optionErrors.values}</FieldError>
              )}
              {optionErrors.value && (
                <FieldError>{Object.values(optionErrors.value)[0]}</FieldError>
              )}
            </Field>
          </div>
        );
      })}

      <div>
        <Button
          type="button"
          variant="outline"
          disabled={options.length >= MAX_OPTIONS}
          onClick={addOption}
        >
          <HugeiconsIcon
            icon={PlusSignIcon}
            strokeWidth={2}
            data-icon="inline-start"
          />
          Add option
        </Button>
        {options.length >= MAX_OPTIONS && (
          <FieldDescription className="mt-2">
            Up to {MAX_OPTIONS} options per product.
          </FieldDescription>
        )}
      </div>
    </FieldSet>
  );
}

export { OptionsSection };
