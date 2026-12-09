import type {
  AdminBrand,
  AdminBrandInput,
  AdminCategory,
  AdminCategoryInput,
  AdminShippingMethod,
  AdminShippingMethodInput,
} from "@/features/admin/types";
import {
  IMAGE_URL_HINT,
  isAllowedImageUrl,
} from "@/features/admin/utils/image-url";
import { SLUG_HINT, isValidSlug, slugify } from "@/features/admin/utils/slug";
import { z } from "zod";

/**
 * Form values and validation for the category, brand and Shipping Method
 * sheets. Fields are kept as typed strings and converted on success.
 */

type FormErrors<Values> = Partial<Record<keyof Values, string>>;

type Validation<Values, Data> =
  | { success: true; data: Data }
  | { success: false; errors: FormErrors<Values> };

/** Runs `schema`, putting each issue on its field (first one wins). */
function validate<Values, Data>(
  schema: z.ZodType<Data, Values>,
  values: Values,
  extraErrors: FormErrors<Values> = {},
): Validation<Values, Data> {
  const result = schema.safeParse(values);
  if (result.success && Object.keys(extraErrors).length === 0)
    return { success: true, data: result.data };

  const errors = { ...extraErrors };
  for (const issue of result.error?.issues ?? []) {
    const field = issue.path[0] as keyof Values | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return { success: false, errors };
}

/**
 * The slug after the name changes: it follows the name while it still
 * matches the old name's slug, and stays put once the admin edits it.
 */
function slugAfterNameChange(slug: string, oldName: string, newName: string) {
  return slug === slugify(oldName) ? slugify(newName) : slug;
}

const name = z
  .string()
  .trim()
  .min(2, { error: "At least 2 characters" })
  .max(60, { error: "At most 60 characters" });

const slug = z.string().trim().refine(isValidSlug, { error: SLUG_HINT });

const imageUrl = z
  .string()
  .trim()
  .refine(isAllowedImageUrl, { error: IMAGE_URL_HINT });

const description = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `At most ${max} characters` });

// Categories

type CategoryFormValues = {
  name: string;
  slug: string;
  description: string;
  image: string;
  isActive: boolean;
};

const categoryFormSchema = z.object({
  name,
  slug,
  description: description(500),
  image: imageUrl,
  isActive: z.boolean(),
});

function toCategoryFormValues(category?: AdminCategory): CategoryFormValues {
  return {
    name: category?.name ?? "",
    slug: category?.slug ?? "",
    description: category?.description ?? "",
    image: category?.image ?? "",
    isActive: category?.isActive ?? true,
  };
}

function validateCategoryForm(
  values: CategoryFormValues,
): Validation<CategoryFormValues, AdminCategoryInput> {
  return validate(categoryFormSchema, values);
}

// Brands

type BrandFormValues = {
  name: string;
  slug: string;
  description: string;
  logo: string;
};

const brandFormSchema = z.object({
  name,
  slug,
  description: description(500),
  logo: imageUrl,
});

function toBrandFormValues(brand?: AdminBrand): BrandFormValues {
  return {
    name: brand?.name ?? "",
    slug: brand?.slug ?? "",
    description: brand?.description ?? "",
    logo: brand?.logo ?? "",
  };
}

function validateBrandForm(
  values: BrandFormValues,
): Validation<BrandFormValues, AdminBrandInput> {
  return validate(brandFormSchema, values);
}

// Shipping Methods

type ShippingMethodFormValues = {
  code: string;
  name: string;
  description: string;
  /** Dollars as typed, like the discount form; stored as cents. */
  price: string;
  freeOverSubtotal: string;
  minDeliveryDays: string;
  maxDeliveryDays: string;
  isActive: boolean;
};

const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

/** Cents → the amount the money fields show (`695` → `"6.95"`). */
function toMoneyInput(cents: number) {
  return (cents / 100).toString();
}

/** What the admin typed in a money field → cents. */
function fromMoneyInput(value: string) {
  return Math.round(Number(value) * 100);
}

const money = z
  .string()
  .trim()
  .refine((value) => MONEY_PATTERN.test(value), {
    error: "Use an amount like 7 or 6.95; 0 for free",
  })
  .transform(fromMoneyInput);

const optionalMoney = z
  .string()
  .trim()
  .refine((value) => value === "" || MONEY_PATTERN.test(value), {
    error: "Use a number like 75 or 74.99, or leave empty",
  })
  .transform((value) => (value === "" ? null : fromMoneyInput(value)));

const optionalDays = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || (/^\d{1,3}$/.test(value) && +value <= 365),
    { error: "Whole days up to 365, or leave empty" },
  )
  .transform((value) => (value === "" ? null : Number(value)));

const shippingMethodFormSchema = z.object({
  code: slug,
  name,
  description: description(200),
  price: money,
  freeOverSubtotal: optionalMoney,
  minDeliveryDays: optionalDays,
  maxDeliveryDays: optionalDays,
  isActive: z.boolean(),
});

function toShippingMethodFormValues(
  method?: AdminShippingMethod,
): ShippingMethodFormValues {
  return {
    code: method?.code ?? "",
    name: method?.name ?? "",
    description: method?.description ?? "",
    price: method ? toMoneyInput(method.price) : "",
    freeOverSubtotal:
      method?.freeOverSubtotal != null
        ? toMoneyInput(method.freeOverSubtotal)
        : "",
    minDeliveryDays: method?.minDeliveryDays?.toString() ?? "",
    maxDeliveryDays: method?.maxDeliveryDays?.toString() ?? "",
    isActive: method?.isActive ?? true,
  };
}

function validateShippingMethodForm(
  values: ShippingMethodFormValues,
): Validation<ShippingMethodFormValues, AdminShippingMethodInput> {
  const min = values.minDeliveryDays.trim();
  const max = values.maxDeliveryDays.trim();
  const extra: FormErrors<ShippingMethodFormValues> =
    /^\d+$/.test(min) && /^\d+$/.test(max) && Number(max) < Number(min)
      ? { maxDeliveryDays: "Must be at least the minimum" }
      : {};
  return validate(shippingMethodFormSchema, values, extra);
}

/** "1–2 business days", "3 business days" or "" for the admin table. */
function describeDeliveryTime(method: {
  minDeliveryDays: number | null;
  maxDeliveryDays: number | null;
}) {
  const { minDeliveryDays: min, maxDeliveryDays: max } = method;
  if (min === null && max === null) return "";
  if (min === null) return `Up to ${max} business days`;
  if (max === null || max === min)
    return `${min} business ${min === 1 ? "day" : "days"}`;
  return `${min}–${max} business days`;
}

export {
  describeDeliveryTime,
  slugAfterNameChange,
  toBrandFormValues,
  toCategoryFormValues,
  toShippingMethodFormValues,
  validateBrandForm,
  validateCategoryForm,
  validateShippingMethodForm,
  type BrandFormValues,
  type CategoryFormValues,
  type FormErrors,
  type ShippingMethodFormValues,
};
