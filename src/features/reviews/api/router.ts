import { revalidateCatalog } from "@/features/products/server/revalidate";
import {
  adjustRating,
  toCustomerReview,
} from "@/features/reviews/server/reviews";
import {
  reviewAuthorName,
  reviewSchema,
} from "@/features/reviews/utils/schema";
import { authedProcedure } from "@/lib/orpc/base";
import { db } from "@/prisma/db";
import { openapi } from "@orpc/openapi";
import { z } from "zod";

const productInput = z.object({ productId: z.uuid() });

/** Whether the user has a delivered order containing the product. */
async function hasBought(userId: string, productId: string) {
  const count = await db.orderItem.count({
    where: { productId, order: { userId, status: "delivered" } },
  });
  return count > 0;
}

/** A shopper's own reviews. Published reviews are read via `catalog.reviews`. */
const reviewsRouter = {
  /** The user's review of a product (any status) and whether they bought it. */
  mine: authedProcedure
    .meta(openapi({ method: "GET", path: "/reviews/mine/{productId}" }))
    .input(productInput)
    .handler(async ({ input, context }) => {
      const [row, isVerifiedPurchase] = await Promise.all([
        db.review.findUnique({
          where: {
            productId_userId: {
              productId: input.productId,
              userId: context.user.id,
            },
          },
        }),
        hasBought(context.user.id, input.productId),
      ]);
      return {
        review: row ? toCustomerReview(row) : null,
        isVerifiedPurchase,
      };
    }),

  /**
   * Saves the user's review for moderation, replacing any earlier one of the
   * same product (one per user per product).
   */
  submit: authedProcedure
    .meta(openapi({ method: "POST", path: "/reviews" }))
    .input(reviewSchema.extend(productInput.shape))
    .handler(async ({ input, context, errors }) => {
      const product = await db.product.findFirst({
        where: { id: input.productId, status: "active" },
        select: { id: true },
      });
      if (!product) throw errors.NOT_FOUND();

      const userId = context.user.id;
      const isVerifiedPurchase = await hasBought(userId, product.id);
      const data = {
        authorName: reviewAuthorName(context.user.name),
        rating: input.rating,
        title: input.title,
        body: input.body,
        status: "pending" as const,
        isVerifiedPurchase,
      };

      const { row, wasPublished } = await db.$transaction(async (tx) => {
        const where = { productId_userId: { productId: product.id, userId } };
        const previous = await tx.review.findUnique({ where });
        if (previous?.status === "published")
          await adjustRating(tx, product.id, { remove: previous.rating });
        const row = await tx.review.upsert({
          where,
          create: { ...data, productId: product.id, userId },
          // A fresh date so the edit sorts as new once published.
          update: { ...data, createdAt: new Date() },
        });
        return { row, wasPublished: previous?.status === "published" };
      });

      // The old version disappears from the product page.
      if (wasPublished) revalidateCatalog();
      return toCustomerReview(row);
    }),
};

export { reviewsRouter };
