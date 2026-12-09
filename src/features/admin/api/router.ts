import {
  brands,
  categories,
  shippingMethods,
} from "@/features/admin/api/catalog-settings";
import {
  archiveProduct,
  createProduct,
  listAdminProducts,
  updateProduct,
} from "@/features/admin/server/products";
import { toPublicUser } from "@/features/auth/utils/user";
import { toDiscountCode } from "@/features/checkout/server/discounts";
import { orderInclude, toOrder } from "@/features/orders/server/mappers";
import { changeOrderStatus } from "@/features/orders/server/status";
import { revalidateCatalog } from "@/features/products/server/revalidate";
import {
  adjustRating,
  toCustomerReview,
} from "@/features/reviews/server/reviews";
import { adminProcedure } from "@/lib/orpc/base";
import { db } from "@/prisma/db";
import { openapi } from "@orpc/openapi";
import { z } from "zod";

const id = z.object({ id: z.uuid() });
const toman = z.number().int().nonnegative();

const productFields = z.object({
  name: z.string().trim().min(3).max(120),
  brand: z.string().trim().min(2).max(60),
  categoryId: z.string().min(1),
  description: z.string().trim().min(20),
  price: toman.positive(),
  compareAtPrice: toman.nullable(),
  stock: z.number().int().nonnegative(),
  featured: z.boolean(),
  tags: z.array(z.string().trim().toLowerCase().min(1)).max(20),
  highlights: z.array(z.string().trim().min(1)).max(10),
});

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

const orderStatus = z.enum(["processing", "shipped", "delivered", "cancelled"]);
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
  value: z.number().int().nonnegative(),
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
    .input(productFields.refine(saleAbovePrice, saleError))
    .handler(async ({ input, errors }) => {
      const product = await createProduct(input);
      if (!product) throw errors.BAD_REQUEST({ message: "Unknown category" });
      revalidateCatalog();
      return product;
    }),

  update: adminProcedure
    .meta(openapi({ method: "PATCH", path: "/admin/products/{id}" }))
    .input(
      productFields
        .partial()
        .extend({
          id: z.uuid(),
          variantStock: z
            .array(
              z.object({ id: z.uuid(), stock: z.number().int().nonnegative() }),
            )
            .optional(),
        })
        .refine(saleAbovePrice, saleError),
    )
    .handler(async ({ input: { id, ...update }, errors }) => {
      const product = await updateProduct(id, update);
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

  /** Processing → shipped → delivered, or processing → cancelled (restocks). */
  setStatus: adminProcedure
    .meta(openapi({ method: "POST", path: "/admin/orders/{id}/status" }))
    .input(id.extend({ status: orderStatus }))
    .handler(async ({ input, context, errors }) => {
      const result = await changeOrderStatus(
        input.id,
        input.status,
        context.user.id,
      );
      if (!result.ok)
        throw result.reason === "not-found"
          ? errors.NOT_FOUND()
          : errors.CONFLICT({
              message: "The order can’t move to that status",
            });
      return result.order;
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
    .input(discountFields.extend({ id: z.uuid().optional() }))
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
        value:
          fields.kind === "percent"
            ? Math.min(fields.value, 100)
            : fields.kind === "fixed"
              ? fields.value
              : 0,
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
  orders,
  users,
  reviews,
  discounts,
  categories,
  brands,
  shippingMethods,
};

export { adminRouter };
