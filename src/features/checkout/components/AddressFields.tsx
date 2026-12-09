"use client";

import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TextField } from "@/components/ui/text-field";
import type { CheckoutErrors } from "@/features/checkout/utils/schema";
import { IRAN_PROVINCES } from "@/lib/iran";

type Defaults = Partial<
  Record<
    | "email"
    | "recipientName"
    | "recipientMobile"
    | "province"
    | "city"
    | "streetAddress"
    | "postalCode",
    string
  >
>;

const provinceItems = IRAN_PROVINCES.map((province) => ({
  value: province,
  label: province,
}));

function ContactFields({
  errors,
  defaults,
}: {
  errors: CheckoutErrors;
  defaults: Defaults;
}) {
  return (
    <FieldGroup className="grid gap-5 sm:grid-cols-2">
      <TextField
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        defaultValue={defaults.email}
        error={errors.email}
        description="We’ll send your receipt here."
      />
    </FieldGroup>
  );
}

/** An Iranian delivery address. `idPrefix` keeps ids unique when the form appears twice. */
function AddressFields({
  errors,
  defaults,
  idPrefix = "field",
}: {
  errors: CheckoutErrors;
  defaults: Defaults;
  idPrefix?: string;
}) {
  const provinceId = `${idPrefix}-province`;
  return (
    <FieldGroup className="grid gap-5 sm:grid-cols-2">
      <TextField
        name="recipientName"
        idPrefix={idPrefix}
        label="Recipient name"
        autoComplete="name"
        defaultValue={defaults.recipientName}
        error={errors.recipientName}
      />
      <TextField
        name="recipientMobile"
        idPrefix={idPrefix}
        label="Recipient mobile"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="0912 345 6789"
        defaultValue={defaults.recipientMobile}
        error={errors.recipientMobile}
        description="The courier calls this number."
      />
      <Field data-invalid={!!errors.province}>
        <FieldLabel htmlFor={provinceId}>Province</FieldLabel>
        <Select
          name="province"
          items={provinceItems}
          defaultValue={defaults.province || null}
        >
          <SelectTrigger
            id={provinceId}
            className="w-full"
            aria-invalid={!!errors.province}
          >
            <SelectValue placeholder="Choose a province" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {provinceItems.map((province) => (
                <SelectItem key={province.value} value={province.value}>
                  {province.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {errors.province && <FieldError>{errors.province}</FieldError>}
      </Field>
      <TextField
        name="city"
        idPrefix={idPrefix}
        label="City"
        autoComplete="address-level2"
        defaultValue={defaults.city}
        error={errors.city}
      />
      <TextField
        name="streetAddress"
        idPrefix={idPrefix}
        label="Street address"
        autoComplete="street-address"
        placeholder="Street, alley, building number, unit"
        defaultValue={defaults.streetAddress}
        error={errors.streetAddress}
        className="sm:col-span-2"
      />
      <TextField
        name="postalCode"
        idPrefix={idPrefix}
        label="Postal code"
        inputMode="numeric"
        autoComplete="postal-code"
        placeholder="10 digits"
        defaultValue={defaults.postalCode}
        error={errors.postalCode}
      />
    </FieldGroup>
  );
}

export { AddressFields, ContactFields, type Defaults as CheckoutDefaults };
