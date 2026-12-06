import type { CustomerReview } from "@/features/reviews/types";
import type { Prisma, Review } from "@/prisma/generated/client";

function toCustomerReview(row: Review): CustomerReview {
  return {
    id: row.id,
    productId: row.productId,
    userId: row.userId,
    author: row.authorName,
    rating: row.rating,
    title: row.title,
    body: row.body,
    date: row.createdAt.toISOString(),
    status: row.status,
    isVerifiedPurchase: row.isVerifiedPurchase,
  };
}

/**
 * Keeps `product.rating_average` / `review_count` in step when a review
 * starts or stops being published. The seeded aggregates stand for more
 * reviews than exist as rows, so they're adjusted rather than recomputed.
 */
async function adjustRating(
  tx: Prisma.TransactionClient,
  productId: string,
  change: { add?: number; remove?: number },
) {
  if (change.add === undefined && change.remove === undefined) return;
  const product = await tx.product.findUnique({
    where: { id: productId },
    select: { ratingAverage: true, reviewCount: true },
  });
  if (!product) return;

  let sum = Number(product.ratingAverage) * product.reviewCount;
  let count = product.reviewCount;
  if (change.remove !== undefined && count > 0) {
    sum -= change.remove;
    count -= 1;
  }
  if (change.add !== undefined) {
    sum += change.add;
    count += 1;
  }
  await tx.product.update({
    where: { id: productId },
    data: {
      reviewCount: count,
      ratingAverage: count > 0 ? (sum / count).toFixed(2) : "0",
    },
  });
}

export { adjustRating, toCustomerReview };
