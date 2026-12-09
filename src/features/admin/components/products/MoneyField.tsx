import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import type { ComponentProps } from "react";

/** A price input with the currency in front; the value is the typed text. */
function MoneyInput({
  value,
  onChange,
  ...props
}: Omit<ComponentProps<typeof InputGroupInput>, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <InputGroup>
      <InputGroupAddon>
        <InputGroupText>$</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </InputGroup>
  );
}

function MoneyField({
  id,
  label,
  value,
  error,
  description,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error?: string | undefined;
  description?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <MoneyInput
        id={id}
        value={value}
        aria-invalid={!!error}
        onChange={onChange}
      />
      {error ? (
        <FieldError>{error}</FieldError>
      ) : (
        description && <FieldDescription>{description}</FieldDescription>
      )}
    </Field>
  );
}

export { MoneyField, MoneyInput };
