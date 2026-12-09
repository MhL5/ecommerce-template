import type { CategoryId, Product } from "@/features/products/types";
import { z } from "zod";

/** Form fields as typed (strings); converted to Toman/arrays on success. */
type ProductFormValues = {
  name: string;
  brand: string;
  categoryId: CategoryId;
  price: string;
  compareAtPrice: string;
  stock: string;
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
    .refine((value) => /^\d+$/.test(value), {
      error: "Whole Toman, like 450000",
    })
    .transform(Number)
    .refine((toman) => toman > 0, { error: `${label} must be above 0` });

const lines = (value: string, separator: RegExp) =>
  value
    .split(separator)
    .map((entry) => entry.trim())
    .filter(Boolean);

const productFormSchema = z
  .object({
    name: z.string().trim().min(3, { error: "Use at least 3 characters" }),
    brand: z.string().trim().min(2, { error: "Brand is required" }),
    categoryId: z.string().min(1, { error: "Choose a category" }),
    price: money("Price"),
    compareAtPrice: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d+$/.test(value), {
        error: "Whole Toman, like 590000, or leave empty",
      })
      .transform((value) => (value === "" ? null : Number(value))),
    stock: z
      .string()
      .trim()
      .regex(/^\d+$/, { error: "Whole number, 0 or more" })
      .transform(Number),
    description: z
      .string()
      .trim()
      .min(20, { error: "Write at least 20 characters" }),
    highlights: z.string().transform((value) => lines(value, /\n/)),
    tags: z
      .string()
      .transform((value) => lines(value, /,/).map((tag) => tag.toLowerCase())),
    featured: z.boolean(),
  })
  .refine(
    (values) =>
      values.compareAtPrice === null || values.compareAtPrice > values.price,
    {
      path: ["compareAtPrice"],
      error: "Must be higher than the price (it's the 'was' price)",
    },
  );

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

const tomanToField = (toman: number | undefined) =>
  toman === undefined ? "" : String(toman);

function toFormValues(product?: Product): ProductFormValues {
  return {
    name: product?.name ?? "",
    brand: product?.brand ?? "",
    // New products start without one; the form asks for it.
    categoryId: product?.categoryId ?? "",
    price: tomanToField(product?.price),
    compareAtPrice: tomanToField(product?.compareAtPrice),
    stock: product ? String(product.stock) : "0",
    description: product?.description ?? "",
    highlights: product?.highlights.join("\n") ?? "",
    tags: product?.tags.join(", ") ?? "",
    featured: product?.featured ?? false,
  };
}

export {
  toFormValues,
  validateProductForm,
  type ProductFormErrors,
  type ProductFormOutput,
  type ProductFormValues,
};
