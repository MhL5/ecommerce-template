"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import type { Discount } from "@/features/cart/utils/totals";
import { useValidateDiscount } from "@/features/checkout/hooks/use-checkout";
import { errorMessage } from "@/lib/errorMessage";
import { Cancel01Icon, DiscountTag01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRef, useState } from "react";

type DiscountCodeFieldProps = {
  applied: Discount | null;
  subtotal: number;
  onApply: (discount: Discount | null) => void;
};

/**
 * Promo code entry, checked by the server. It lives inside the checkout form,
 * so the input has no `name` and Enter applies the code instead of submitting
 * the order. The order is re-validated when it's placed.
 */
function DiscountCodeField({
  applied,
  subtotal,
  onApply,
}: DiscountCodeFieldProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { validateDiscount, isPending } = useValidateDiscount();

  async function apply() {
    if (isPending) return;
    if (!value.trim()) {
      setError("Enter a code");
      return;
    }
    // A Guest's per-customer limit is counted by the email typed above.
    const email = inputRef.current?.form?.elements.namedItem("email");
    let result;
    try {
      result = await validateDiscount(
        value,
        subtotal,
        email instanceof HTMLInputElement ? email.value : undefined,
      );
    } catch (error) {
      setError(errorMessage(error, "Couldn’t check that code"));
      return;
    }
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setValue("");
    onApply(result.discount);
  }

  if (applied) {
    return (
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="flex min-w-0 items-center gap-2">
          <Badge variant="secondary">
            <HugeiconsIcon icon={DiscountTag01Icon} strokeWidth={2} />
            {applied.code}
          </Badge>
          <span className="truncate text-muted-foreground">
            {applied.description}
          </span>
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove code ${applied.code}`}
          onClick={() => onApply(null)}
        >
          <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
        </Button>
      </div>
    );
  }

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor="discount-code">Discount code</FieldLabel>
      <InputGroup>
        <InputGroupInput
          ref={inputRef}
          id="discount-code"
          value={value}
          placeholder="e.g. WELCOME10"
          autoComplete="off"
          aria-invalid={!!error}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void apply();
            }
          }}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            variant="secondary"
            disabled={isPending}
            onClick={() => void apply()}
          >
            Apply
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}

export { DiscountCodeField };
