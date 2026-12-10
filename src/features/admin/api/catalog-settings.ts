import {
  type Failure,
  deleteBrand,
  deleteCategory,
  deleteShippingMethod,
  listBrands,
  listCategories,
  listShippingMethods,
  moveCategory,
  moveShippingMethod,
  saveBrand,
  saveCategory,
  saveShippingMethod,
  setShippingMethodActive,
} from "@/features/admin/server/catalog-settings";
import {
  IMAGE_URL_HINT,
  isAllowedImageUrl,
} from "@/features/admin/utils/image-url";
import { SLUG_HINT, isValidSlug } from "@/features/admin/utils/slug";
import { revalidateShippingMethods } from "@/features/checkout/server/shipping";
import { revalidateCatalog } from "@/features/products/server/revalidate";
import { pluralize } from "@/lib/format";
import { MAX_MONEY_TOMAN } from "@/lib/money";
import { adminProcedure } from "@/lib/orpc/base";
import { openapi } from "@orpc/openapi";
import { z } from "zod";

/**
 * Admin procedures for categories, brands and Shipping Methods, merged into
 * `adminRouter`. Category and brand edits change what the shop shows, so they
 * revalidate the catalogue; Shipping Method edits revalidate checkout's list.
 */

const id = z.object({ id: z.uuid() });
const move = id.extend({ direction: z.enum(["up", "down"]) });
/** Integer Toman, capped so it fits the `int4` money columns. */
const toman = z.number().int().nonnegative().max(MAX_MONEY_TOMAN);
const days = z.number().int().min(0).max(365).nullable();

const slug = z.string().trim().refine(isValidSlug, { error: SLUG_HINT });
const imageUrl = z
  .string()
  .trim()
  .refine(isAllowedImageUrl, { error: IMAGE_URL_HINT });

const categoryFields = z.object({
  name: z.string().trim().min(2).max(60),
  slug,
  description: z.string().trim().max(500),
  image: imageUrl,
  isActive: z.boolean(),
});

const brandFields = z.object({
  name: z.string().trim().min(2).max(60),
  slug,
  description: z.string().trim().max(500),
  logo: imageUrl,
});

const shippingMethodFields = z.object({
  /** Ignored on update: the code is fixed once created. */
  code: slug,
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(200),
  price: toman,
  freeOverSubtotal: toman.nullable(),
  minDeliveryDays: days,
  maxDeliveryDays: days,
  isActive: z.boolean(),
});

const deliveryRange = {
  check: (values: {
    minDeliveryDays: number | null;
    maxDeliveryDays: number | null;
  }) =>
    values.minDeliveryDays === null ||
    values.maxDeliveryDays === null ||
    values.minDeliveryDays <= values.maxDeliveryDays,
  error: { path: ["maxDeliveryDays"], error: "Must be at least the minimum" },
};

type ErrorFactory = (options?: { message?: string }) => Error;

/** The oRPC error for a failed save, delete or toggle. */
function toError(
  failure: Failure,
  errors: { NOT_FOUND: ErrorFactory; CONFLICT: ErrorFactory },
  messages: {
    taken?: (by: string) => string;
    inUse?: (count: number) => string;
  },
) {
  switch (failure.reason) {
    case "not-found":
      return errors.NOT_FOUND();
    case "taken":
      return errors.CONFLICT({ message: messages.taken?.(failure.by) });
    case "in-use":
      return errors.CONFLICT({ message: messages.inUse?.(failure.count) });
    case "last-active":
      return errors.CONFLICT({
        message:
          "Keep at least one active Shipping Method so shoppers can check out",
      });
  }
}

const categoryMessages = {
  taken: (by: string) => `This slug is already used by ${by}`,
  inUse: (count: number) =>
    `${pluralize(count, "product")} still use this category. Move them to another category first.`,
};

const brandMessages = {
  taken: (by: string) => `This slug is already used by ${by}`,
  inUse: (count: number) =>
    `${pluralize(count, "product")} still use this brand. Change their brand first.`,
};

const shippingMessages = {
  taken: (by: string) => `This code is already used by ${by}`,
};

const categories = {
  /** Every category in shop order, including hidden ones. */
  list: adminProcedure
    .meta(openapi({ method: "GET", path: "/admin/categories" }))
    .handler(() => listCategories()),

  /** Creates a category (at the end), or updates it when `id` is given. */
  save: adminProcedure
    .meta(openapi({ method: "POST", path: "/admin/categories" }))
    .input(categoryFields.extend({ id: z.uuid().optional() }))
    .handler(async ({ input: { id, ...fields }, errors }) => {
      const result = await saveCategory(fields, id);
      if (!result.ok) throw toError(result, errors, categoryMessages);
      revalidateCatalog();
      return result.value;
    }),

  /** Swaps a category with its neighbour in the shop order. */
  move: adminProcedure
    .meta(openapi({ method: "POST", path: "/admin/categories/{id}/move" }))
    .input(move)
    .handler(async ({ input, errors }) => {
      if (!(await moveCategory(input.id, input.direction)))
        throw errors.NOT_FOUND();
      revalidateCatalog();
      return { ok: true };
    }),

  /** Only categories no product uses. */
  delete: adminProcedure
    .meta(openapi({ method: "DELETE", path: "/admin/categories/{id}" }))
    .input(id)
    .handler(async ({ input, errors }) => {
      const result = await deleteCategory(input.id);
      if (!result.ok) throw toError(result, errors, categoryMessages);
      revalidateCatalog();
      return { ok: true };
    }),
};

const brands = {
  /** Every brand, A–Z. */
  list: adminProcedure
    .meta(openapi({ method: "GET", path: "/admin/brands" }))
    .handler(() => listBrands()),

  /** Creates a brand, or updates it when `id` is given. */
  save: adminProcedure
    .meta(openapi({ method: "POST", path: "/admin/brands" }))
    .input(brandFields.extend({ id: z.uuid().optional() }))
    .handler(async ({ input: { id, ...fields }, errors }) => {
      const result = await saveBrand(fields, id);
      if (!result.ok) throw toError(result, errors, brandMessages);
      revalidateCatalog();
      return result.value;
    }),

  /** Only brands no product uses. */
  delete: adminProcedure
    .meta(openapi({ method: "DELETE", path: "/admin/brands/{id}" }))
    .input(id)
    .handler(async ({ input, errors }) => {
      const result = await deleteBrand(input.id);
      if (!result.ok) throw toError(result, errors, brandMessages);
      revalidateCatalog();
      return { ok: true };
    }),
};

const shippingMethods = {
  /** Every Shipping Method in checkout order, including inactive ones. */
  list: adminProcedure
    .meta(openapi({ method: "GET", path: "/admin/shipping-methods" }))
    .handler(() => listShippingMethods()),

  /** Creates a method (at the end), or updates it when `id` is given. */
  save: adminProcedure
    .meta(openapi({ method: "POST", path: "/admin/shipping-methods" }))
    .input(
      shippingMethodFields
        .extend({ id: z.uuid().optional() })
        .refine(deliveryRange.check, deliveryRange.error),
    )
    .handler(async ({ input: { id, ...fields }, errors }) => {
      const result = await saveShippingMethod(fields, id);
      if (!result.ok) throw toError(result, errors, shippingMessages);
      revalidateShippingMethods();
      return result.value;
    }),

  setActive: adminProcedure
    .meta(
      openapi({ method: "POST", path: "/admin/shipping-methods/{id}/active" }),
    )
    .input(id.extend({ isActive: z.boolean() }))
    .handler(async ({ input, errors }) => {
      const result = await setShippingMethodActive(input.id, input.isActive);
      if (!result.ok) throw toError(result, errors, shippingMessages);
      revalidateShippingMethods();
      return result.value;
    }),

  /** Swaps a method with its neighbour in the checkout order. */
  move: adminProcedure
    .meta(
      openapi({ method: "POST", path: "/admin/shipping-methods/{id}/move" }),
    )
    .input(move)
    .handler(async ({ input, errors }) => {
      if (!(await moveShippingMethod(input.id, input.direction)))
        throw errors.NOT_FOUND();
      revalidateShippingMethods();
      return { ok: true };
    }),

  /**
   * Deletes a method no Order used; one Orders point at is deactivated
   * instead (`deleted: false`).
   */
  delete: adminProcedure
    .meta(openapi({ method: "DELETE", path: "/admin/shipping-methods/{id}" }))
    .input(id)
    .handler(async ({ input, errors }) => {
      const result = await deleteShippingMethod(input.id);
      if (!result.ok) throw toError(result, errors, shippingMessages);
      revalidateShippingMethods();
      return result.value;
    }),
};

export { brands, categories, shippingMethods };
