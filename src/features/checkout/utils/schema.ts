import {
  normalizeIranMobile,
  normalizeIranPostalCode,
  normalizeIranProvince,
} from "@/lib/iran";
import { z } from "zod";

const required = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, { error: `${label} is required` });

/** A required field stored in the form `normalize` returns; `null` means invalid. */
const normalized = (
  label: string,
  normalize: (value: string) => string | null,
  error: string,
) =>
  required(label).transform((value, ctx) => {
    const result = normalize(value);
    if (result === null) {
      ctx.issues.push({ code: "custom", message: error, input: value });
      return z.NEVER;
    }
    return result;
  });

const checkoutSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: "Email is required" })
    .pipe(z.email({ error: "Enter a valid email address" })),

  recipientName: required("Recipient name"),
  recipientMobile: normalized(
    "Recipient mobile",
    normalizeIranMobile,
    "Enter a mobile number like 0912 345 6789",
  ),
  province: normalized("Province", normalizeIranProvince, "Choose a province"),
  city: required("City"),
  streetAddress: required("Street address"),
  postalCode: normalized(
    "Postal code",
    normalizeIranPostalCode,
    "Enter the 10-digit postal code",
  ),

  shippingMethod: z
    .string({ error: "Choose a shipping method" })
    .min(1, { error: "Choose a shipping method" }),
});

/** What the browser sends to place an order. Payment happens on the gateway. */
const placeOrderSchema = checkoutSchema.extend({
  discountCode: z.string().max(40).optional(),
});

type CheckoutInput = z.input<typeof checkoutSchema>;
type PlaceOrderInput = z.input<typeof placeOrderSchema>;
type CheckoutValues = z.output<typeof checkoutSchema>;
type CheckoutField = keyof CheckoutInput;
type CheckoutErrors = Partial<Record<CheckoutField, string>>;

/** Validates raw form values and returns either data or per-field messages. */
function validateCheckout(
  input: Record<string, unknown>,
):
  | { success: true; data: CheckoutValues }
  | { success: false; errors: CheckoutErrors } {
  const result = checkoutSchema.safeParse(input);
  if (result.success) return { success: true, data: result.data };

  const errors: CheckoutErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as CheckoutField | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return { success: false, errors };
}

/** The validated form as sent to the server. */
function toPlaceOrderInput(
  values: CheckoutValues,
  discountCode?: string,
): PlaceOrderInput {
  return {
    email: values.email,
    recipientName: values.recipientName,
    recipientMobile: values.recipientMobile,
    province: values.province,
    city: values.city,
    streetAddress: values.streetAddress,
    postalCode: values.postalCode,
    shippingMethod: values.shippingMethod,
    ...(discountCode ? { discountCode } : {}),
  };
}

export {
  checkoutSchema,
  placeOrderSchema,
  toPlaceOrderInput,
  validateCheckout,
  type CheckoutErrors,
  type CheckoutField,
  type CheckoutInput,
  type CheckoutValues,
};
