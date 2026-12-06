"use client";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  type ShippingMethod,
  getShippingCost,
} from "@/features/cart/utils/totals";
import { formatPrice } from "@/lib/format";

function ShippingMethodField({
  methods,
  value,
  onChange,
  subtotal,
}: {
  methods: ShippingMethod[];
  /** The chosen method's code. */
  value: string;
  onChange: (value: string) => void;
  subtotal: number;
}) {
  return (
    <RadioGroup
      name="shippingMethod"
      value={value}
      onValueChange={(next) => onChange(next as string)}
      aria-label="Shipping method"
    >
      {methods.map((method) => {
        const id = `shipping-${method.code}`;
        const cost = getShippingCost(subtotal, method);
        return (
          <FieldLabel key={method.code} htmlFor={id}>
            <Field orientation="horizontal">
              <RadioGroupItem
                id={id}
                value={method.code}
                aria-label={`${method.name} shipping, ${method.description}`}
              />
              <FieldContent>
                <FieldTitle>{method.name}</FieldTitle>
                <FieldDescription>{method.description}</FieldDescription>
              </FieldContent>
              <span className="text-sm font-medium tabular-nums">
                {cost === 0 ? "Free" : formatPrice(cost)}
              </span>
            </Field>
          </FieldLabel>
        );
      })}
    </RadioGroup>
  );
}

export { ShippingMethodField };
