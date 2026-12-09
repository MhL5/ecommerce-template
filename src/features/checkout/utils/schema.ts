import {
  normalizeIranMobile,
  normalizeIranPostalCode,
  normalizeIranProvince,
} from "@/lib/iran";
import { z } from "zod";

/** Luhn checksum, so obviously mistyped card numbers are caught. */
function passesLuhn(digits: string) {
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index--) {
    let digit = Number(digits[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

/** `MM/YY` that is this month or later. */
function isFutureExpiry(value: string, now = new Date()) {
  const match = /^(\d{2})\s*\/\s*(\d{2})$/.exec(value);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;
  const endOfMonth = new Date(year, month, 0, 23, 59, 59);
  return endOfMonth >= now;
}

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

  cardName: required("Name on card"),
  cardNumber: z
    .string()
    .transform((value) => value.replace(/[\s-]/g, ""))
    .pipe(
      z
        .string()
        .regex(/^\d{13,19}$/, { error: "Enter a valid card number" })
        .refine(passesLuhn, { error: "That card number isn’t valid" }),
    ),
  cardExpiry: z
    .string()
    .trim()
    .refine((value) => isFutureExpiry(value), {
      error: "Use a future date as MM/YY",
    }),
  cardCvc: z
    .string()
    .trim()
    .regex(/^\d{3,4}$/, { error: "3 or 4 digits" }),
});

/** "Visa", "Mastercard", … from the card number's prefix. */
function cardBrand(cardNumber: string) {
  if (cardNumber.startsWith("4")) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(cardNumber)) return "Mastercard";
  if (/^3[47]/.test(cardNumber)) return "American Express";
  return "Card";
}

/**
 * What the browser sends to place an order: the form minus the card, which
 * never leaves the browser. Only its brand and last four digits are sent.
 */
const placeOrderSchema = checkoutSchema
  .omit({ cardName: true, cardNumber: true, cardExpiry: true, cardCvc: true })
  .extend({
    discountCode: z.string().max(40).optional(),
    card: z.object({
      brand: z.string().max(30),
      last4: z.string().regex(/^\d{4}$/),
    }),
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

/** The validated form as sent to the server: the card is reduced to brand and last four. */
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
    card: {
      brand: cardBrand(values.cardNumber),
      last4: values.cardNumber.slice(-4),
    },
    ...(discountCode ? { discountCode } : {}),
  };
}

/** Published test card that passes Luhn. */
const TEST_CARD = {
  cardName: "Test Customer",
  cardNumber: "4242 4242 4242 4242",
  cardExpiry: "12/30",
  cardCvc: "123",
} as const;

export {
  cardBrand,
  checkoutSchema,
  placeOrderSchema,
  isFutureExpiry,
  passesLuhn,
  TEST_CARD,
  toPlaceOrderInput,
  validateCheckout,
  type CheckoutErrors,
  type CheckoutField,
  type CheckoutInput,
  type CheckoutValues,
};
