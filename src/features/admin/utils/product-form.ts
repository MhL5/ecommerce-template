import type { CategoryId, Product } from "@/features/products/types";
import { z } from "zod";

/**
 * Product fields as typed (strings); converted to arrays on success. Prices
 * and stock belong to the Variants (see `variant-form.ts`).
 */
type ProductFormValues = {
  name: string;
  brand: string;
  categoryId: CategoryId;
  description: string;
  highlights: string;
  tags: string;
  featured: boolean;
};

const money = (label: string) =>
  z
    .string()
    .trim()
    .min(1, { error: `${label} is required` })
    .refine((value) => /^\d+(\.\d{1,2})?$/.test(value), {
      error: "Use a number like 49 or 49.99",
    })
    .transform((value) => Math.round(Number(value) * 100))
    .refine((cents) => cents > 0, { error: `${label} must be above $0` });

const optionalMoney = z
  .string()
  .trim()
  .refine((value) => value === "" || /^\d+(\.\d{1,2})?$/.test(value), {
    error: "Use a number like 59.99, or leave empty",
  })
  .transform((value) =>
    value === "" ? null : Math.round(Number(value) * 100),
  );

const wholeNumber = z
  .string()
  .trim()
  .regex(/^\d+$/, { error: "Whole number, 0 or more" })
  .transform(Number);

/** One Variant row as typed: its own SKU, prices and stock. */
type VariantFormValues = {
  sku: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  isActive: boolean;
};

const variantFormSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .max(64, { error: "Use at most 64 characters" })
      .transform((sku) => sku || null),
    price: money("Price"),
    compareAtPrice: optionalMoney,
    stock: wholeNumber,
    isActive: z.boolean(),
  })
  .refine(
    (values) =>
      values.compareAtPrice === null || values.compareAtPrice > values.price,
    {
      path: ["compareAtPrice"],
      error: "Must be higher than the price (it's the 'was' price)",
    },
  );

type VariantFormOutput = z.output<typeof variantFormSchema>;
type VariantFormErrors = Partial<Record<keyof VariantFormValues, string>>;

function validateVariantForm(
  values: VariantFormValues,
):
  | { success: true; data: VariantFormOutput }
  | { success: false; errors: VariantFormErrors } {
  const result = variantFormSchema.safeParse(values);
  if (result.success) return { success: true, data: result.data };
  const errors: VariantFormErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof VariantFormValues | undefined;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return { success: false, errors };
}

const lines = (value: string, separator: RegExp) =>
  value
    .split(separator)
    .map((entry) => entry.trim())
    .filter(Boolean);

const productFormSchema = z.object({
  name: z.string().trim().min(3, { error: "Use at least 3 characters" }),
  brand: z.string().trim().min(2, { error: "Brand is required" }),
  categoryId: z.string().min(1, { error: "Choose a category" }),
  description: z
    .string()
    .trim()
    .min(20, { error: "Write at least 20 characters" }),
  highlights: z.string().transform((value) => lines(value, /\n/)),
  tags: z
    .string()
    .transform((value) => lines(value, /,/).map((tag) => tag.toLowerCase())),
  featured: z.boolean(),
});

type ProductFormOutput = z.output<typeof productFormSchema>;
type ProductFormErrors = Partial<Record<keyof ProductFormValues, string>>;

function validateProductForm(
  values: ProductFormValues,
):
  | { success: true; data: ProductFormOutput }
  | { success: false; errors: ProductFormErrors } {
  const result = productFormSchema.safeParse(values);
  if (result.success) return { success: true, data: result.data };
  const errors: ProductFormErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof ProductFormValues | undefined;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return { success: false, errors };
}

const centsToField = (cents: number | null | undefined) =>
  cents == null ? "" : (cents / 100).toFixed(2).replace(/\.00$/, "");

function toFormValues(product?: Product): ProductFormValues {
  return {
    name: product?.name ?? "",
    brand: product?.brand ?? "",
    // New products start without one; the form asks for it.
    categoryId: product?.categoryId ?? "",
    description: product?.description ?? "",
    highlights: product?.highlights.join("\n") ?? "",
    tags: product?.tags.join(", ") ?? "",
    featured: product?.featured ?? false,
  };
}

export {
  centsToField,
  toFormValues,
  validateProductForm,
  validateVariantForm,
  type ProductFormErrors,
  type ProductFormOutput,
  type ProductFormValues,
  type VariantFormErrors,
  type VariantFormOutput,
  type VariantFormValues,
};
