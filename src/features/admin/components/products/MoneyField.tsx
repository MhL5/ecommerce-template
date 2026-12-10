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

/** A whole-Toman price input; the value is the typed text. */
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
      <InputGroupInput
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupText>Toman</InputGroupText>
      </InputGroupAddon>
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
