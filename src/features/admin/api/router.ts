import {
  attributeValuesInput,
  attributes,
} from "@/features/admin/api/attributes";
import {
  brands,
  categories,
  shippingMethods,
} from "@/features/admin/api/catalog-settings";
import { resolveAttributeValues } from "@/features/admin/server/attributes";
import {
  newProductImagesInput,
  productImages,
} from "@/features/admin/api/product-images";
import {
  archiveProduct,
  createProduct,
  listAdminProducts,
  updateProduct,
} from "@/features/admin/server/products";
import { VariantSaveError } from "@/features/admin/server/variants";
import {
  MAX_OPTIONS,
  MAX_VARIANTS,
  combinationProblem,
} from "@/features/admin/utils/variants";
import { toPublicUser } from "@/features/auth/utils/user";
import { toDiscountCode } from "@/features/checkout/server/discounts";
import { orderInclude, toOrder } from "@/features/orders/server/mappers";
import { changeOrderStatus } from "@/features/orders/server/status";
import { revalidateCatalog } from "@/features/products/server/revalidate";
import {
  adjustRating,
  toCustomerReview,
} from "@/features/reviews/server/reviews";
import { MAX_MONEY_TOMAN } from "@/lib/money";
import { adminProcedure } from "@/lib/orpc/base";
import { db } from "@/prisma/db";
import { Prisma } from "@/prisma/generated/client";
import { openapi } from "@orpc/openapi";
import { z } from "zod";

const id = z.object({ id: z.uuid() });
/** Integer Toman, capped so it fits the `int4` money columns. */
const toman = z.number().int().nonnegative().max(MAX_MONEY_TOMAN);

const saleAbovePrice = (values: {
  price?: number | undefined;
  compareAtPrice?: number | null | undefined;
}) =>
  values.compareAtPrice == null ||
  values.price === undefined ||
  values.compareAtPrice > values.price;

const saleError = {
  path: ["compareAtPrice"],
  error: "Must be higher than the price",
};

const label = z.string().trim().min(1).max(40);

/** Options in display order; `id`s keep existing rows through renames. */
const optionsInput = z
  .array(
    z.object({
      id: z.uuid().optional(),
      name: label,
      values: z
        .array(z.object({ id: z.uuid().optional(), value: label }))
        .min(1)
        .max(30),
    }),
  )
  .max(MAX_OPTIONS);

/** One per combination, by value names in option order (`[]` without options). */
const variantsInput = z
  .array(
    z
      .object({
        values: z.array(z.string().trim()),
        sku: z
          .string()
          .trim()
          .max(64)
          .nullable()
          .transform((sku) => sku || null),
        price: toman.positive(),
        compareAtPrice: toman.nullable(),
        stock: z.number().int().nonnegative(),
        isActive: z.boolean(),
      })
      .refine(saleAbovePrice, saleError),
  )
  .min(1)
  .max(MAX_VARIANTS);

const lower = (value: string) => value.toLowerCase();
const hasDuplicates = (values: string[]) =>
  new Set(values.map(lower)).size !== values.length;

/** Options and Variants that fit together; checked whenever both are sent. */
function checkVariantSetup(
  input: {
    options?: z.output<typeof optionsInput> | undefined;
    variants?: z.output<typeof variantsInput> | undefined;
  },
  ctx: z.RefinementCtx,
) {
  const { options, variants } = input;
  if (!options && !variants) return;
  if (!options || !variants) {
    ctx.addIssue({
      code: "custom",
      path: [options ? "variants" : "options"],
      message: "Send options and variants together",
    });
    return;
  }
  if (hasDuplicates(options.map((option) => option.name)))
    ctx.addIssue({
      code: "custom",
      path: ["options"],
      message: "Option names must be different",
    });
  options.forEach((option, index) => {
    if (hasDuplicates(option.values.map((value) => value.value)))
      ctx.addIssue({
        code: "custom",
        path: ["options", index, "values"],
        message: `${option.name} has the same value twice`,
      });
  });
  const problem = combinationProblem(
    options.map((option) => option.values.map((value) => value.value)),
    variants.map((variant) => variant.values),
  );
  if (problem)
    ctx.addIssue({ code: "custom", path: ["variants"], message: problem });
  if (!variants.some((variant) => variant.isActive))
    ctx.addIssue({
      code: "custom",
      path: ["variants"],
      message: "Keep at least one variant active",
    });
}

const productFields = z.object({
  name: z.string().trim().min(3).max(120),
  brand: z.string().trim().min(2).max(60),
  categoryId: z.string().min(1),
  description: z.string().trim().min(20),
  featured: z.boolean(),
  tags: z.array(z.string().trim().toLowerCase().min(1)).max(20),
  highlights: z.array(z.string().trim().min(1)).max(10),
  options: optionsInput,
  variants: variantsInput,
  /** Leave out to keep the Product's Attribute values as they are. */
  attributes: attributeValuesInput.optional(),
});

/** Checks Attribute values up front; `undefined` when none were sent. */
async function attributeRows(
  input: z.output<typeof attributeValuesInput> | undefined,
  invalid: (message: string) => Error,
) {
  if (!input) return undefined;
  const result = await resolveAttributeValues(input);
  if ("error" in result) throw invalid(result.error);
  return result.rows;
}

/** A SKU already taken becomes a message the admin can act on. */
async function savingVariants<T>(
  save: () => Promise<T>,
  conflict: (message: string) => Error,
) {
  try {
    return await save();
  } catch (error) {
    if (error instanceof VariantSaveError) throw conflict(error.message);
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      throw conflict("A SKU you entered is already in use");
    throw error;
  }
}

const orderStatus = z.enum([
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
]);
const reviewStatus = z.enum(["pending", "published", "rejected"]);

/** `YYYY-MM-DD` → midnight UTC. */
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable()
  .transform((value) => (value ? new Date(`${value}T00:00:00.000Z`) : null));

const discountFields = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,20}$/),
  description: z.string().trim().min(3),
  kind: z.enum(["percent", "fixed", "free-shipping"]),
  // Percent (checked to be 1–100 below) or Toman, depending on `kind`.
  value: toman,
  minSubtotal: toman.optional(),
  startsAt: day,
  endsAt: day,
  usageLimit: z.number().int().positive().nullable(),
  usageLimitPerCustomer: z.number().int().positive().nullable(),
  isActive: z.boolean(),
});

const products = {
  list: adminProcedure
    .meta(openapi({ method: "GET", path: "/admin/products" }))
    .handler(() => listAdminProducts()),

  create: adminProcedure
    .meta(openapi({ method: "POST", path: "/admin/products" }))
    .input(
      productFields
        .extend({ images: newProductImagesInput.optional() })
        .superRefine(checkVariantSetup),
    )
    .handler(async ({ input, errors }) => {
      const attributes = await attributeRows(input.attributes, (message) =>
        errors.BAD_REQUEST({ message }),
      );
      const product = await savingVariants(
        () => createProduct({ ...input, attributes }),
        (message) => errors.CONFLICT({ message }),
      );
      if (!product) throw errors.BAD_REQUEST({ message: "Unknown category" });
      revalidateCatalog();
      return product;
    }),

  update: adminProcedure
    .meta(openapi({ method: "PATCH", path: "/admin/products/{id}" }))
    .input(
      productFields
        .partial()
        .extend({ id: z.uuid() })
        .superRefine(checkVariantSetup),
    )
    .handler(async ({ input: { id, ...update }, errors }) => {
      const attributes = await attributeRows(update.attributes, (message) =>
        errors.BAD_REQUEST({ message }),
      );
      const product = await savingVariants(
        () => updateProduct(id, { ...update, attributes }),
        (message) => errors.CONFLICT({ message }),
      );
      if (!product) throw errors.NOT_FOUND();
      revalidateCatalog();
      return product;
    }),

  delete: adminProcedure
    .meta(openapi({ method: "DELETE", path: "/admin/products/{id}" }))
    .input(id)
    .handler(async ({ input, errors }) => {
      if (!(await archiveProduct(input.id))) throw errors.NOT_FOUND();
      revalidateCatalog();
      return { ok: true };
    }),

  images: productImages,
};

const orders = {
  /** Every order, newest first. */
  list: adminProcedure
    .meta(openapi({ method: "GET", path: "/admin/orders" }))
    .handler(async () => {
      const rows = await db.order.findMany({
        include: orderInclude,
        orderBy: { createdAt: "desc" },
      });
      return rows.map(toOrder);
    }),

  /**
   * Processing → shipped (needs `trackingCode`) → delivered, or processing →
   * cancelled (restocks). Cancelled or delivered → refunded (money returned
   * outside the store; optional `note`, never restocks).
   */
  setStatus: adminProcedure
    .meta(openapi({ method: "POST", path: "/admin/orders/{id}/status" }))
    .input(
      id.extend({
        status: orderStatus,
        trackingCode: z.string().trim().max(64).optional(),
        deliveryCompany: z.string().trim().max(64).optional(),
        note: z.string().trim().max(500).optional(),
      }),
    )
    .handler(async ({ input, context, errors }) => {
      const { id: orderId, status, ...details } = input;
      const result = await changeOrderStatus(
        orderId,
        status,
        context.user.id,
        details,
      );
      if (result.ok) return result.order;
      switch (result.reason) {
        case "not-found":
          throw errors.NOT_FOUND();
        case "tracking-code-required":
          throw errors.BAD_REQUEST({
            message: "Enter the tracking code to mark the order as shipped",
          });
        case "not-paid":
          throw errors.CONFLICT({
            message: "This order was never paid, so there is nothing to refund",
          });
        case "invalid-transition":
          throw errors.CONFLICT({
            message: "The order can’t move to that status",
          });
      }
    }),
};

const users = {
  /** Every account, oldest first, without credentials. */
  list: adminProcedure
    .meta(openapi({ method: "GET", path: "/admin/users" }))
    .handler(async () => {
      const rows = await db.user.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          email: true,
          phoneNumber: true,
          role: true,
          createdAt: true,
        },
      });
      return rows.map(toPublicUser);
    }),
};

const reviews = {
  /**
   * Reviews written by shoppers (the moderation queue and its history).
   * Imported catalogue reviews without an author account are left out.
   */
  list: adminProcedure
    .meta(openapi({ method: "GET", path: "/admin/reviews" }))
    .handler(async () => {
      const rows = await db.review.findMany({
        where: {
          OR: [{ userId: { not: null } }, { status: { not: "published" } }],
        },
        orderBy: { createdAt: "desc" },
      });
      return rows.map(toCustomerReview);
    }),

  setStatus: adminProcedure
    .meta(openapi({ method: "POST", path: "/admin/reviews/{id}/status" }))
    .input(id.extend({ status: reviewStatus }))
    .handler(async ({ input, errors }) => {
      const row = await db.$transaction(async (tx) => {
        const review = await tx.review.findUnique({ where: { id: input.id } });
        if (!review) return null;
        const was = review.status === "published";
        const now = input.status === "published";
        if (was !== now)
          await adjustRating(
            tx,
            review.productId,
            now ? { add: review.rating } : { remove: review.rating },
          );
        return tx.review.update({
          where: { id: review.id },
          data: { status: input.status },
        });
      });
      if (!row) throw errors.NOT_FOUND();
      revalidateCatalog();
      return toCustomerReview(row);
    }),

  delete: adminProcedure
    .meta(openapi({ method: "DELETE", path: "/admin/reviews/{id}" }))
    .input(id)
    .handler(async ({ input, errors }) => {
      const removed = await db.$transaction(async (tx) => {
        const review = await tx.review.findUnique({ where: { id: input.id } });
        if (!review) return false;
        if (review.status === "published")
          await adjustRating(tx, review.productId, { remove: review.rating });
        await tx.review.delete({ where: { id: review.id } });
        return true;
      });
      if (!removed) throw errors.NOT_FOUND();
      revalidateCatalog();
      return { ok: true };
    }),
};

const discounts = {
  /** Newest first. */
  list: adminProcedure
    .meta(openapi({ method: "GET", path: "/admin/discounts" }))
    .handler(async () => {
      const rows = await db.discount.findMany({
        orderBy: { createdAt: "desc" },
      });
      return rows.map(toDiscountCode);
    }),

  /** Creates a code, or updates it when `id` is given. Codes are unique. */
  save: adminProcedure
    .meta(openapi({ method: "POST", path: "/admin/discounts" }))
    .input(
      discountFields
        .extend({ id: z.uuid().optional() })
        .refine(
          (fields) =>
            fields.kind !== "percent" ||
            (fields.value >= 1 && fields.value <= 100),
          { path: ["value"], error: "Percent must be between 1 and 100" },
        ),
    )
    .handler(async ({ input: { id, ...fields }, errors }) => {
      const clash = await db.discount.findUnique({
        where: { code: fields.code },
        select: { id: true },
      });
      if (clash && clash.id !== id)
        throw errors.CONFLICT({ message: `${fields.code} already exists` });

      const data = {
        ...fields,
        kind:
          fields.kind === "free-shipping"
            ? ("free_shipping" as const)
            : fields.kind,
        value: fields.kind === "free-shipping" ? 0 : fields.value,
        minSubtotal: fields.minSubtotal ?? null,
      };
      if (!id) return toDiscountCode(await db.discount.create({ data }));

      const updated = await db.discount.updateManyAndReturn({
        where: { id },
        data,
      });
      if (!updated[0]) throw errors.NOT_FOUND();
      return toDiscountCode(updated[0]);
    }),

  setActive: adminProcedure
    .meta(openapi({ method: "POST", path: "/admin/discounts/{id}/active" }))
    .input(id.extend({ isActive: z.boolean() }))
    .handler(async ({ input, errors }) => {
      const updated = await db.discount.updateManyAndReturn({
        where: { id: input.id },
        data: { isActive: input.isActive },
      });
      if (!updated[0]) throw errors.NOT_FOUND();
      return toDiscountCode(updated[0]);
    }),

  /** Orders keep their code text; their link to the discount is cleared. */
  delete: adminProcedure
    .meta(openapi({ method: "DELETE", path: "/admin/discounts/{id}" }))
    .input(id)
    .handler(async ({ input, errors }) => {
      const { count } = await db.discount.deleteMany({
        where: { id: input.id },
      });
      if (count === 0) throw errors.NOT_FOUND();
      return { ok: true };
    }),
};

const adminRouter = {
  products,
  attributes,
  orders,
  users,
  reviews,
  discounts,
  categories,
  brands,
  shippingMethods,
};

export { adminRouter };
