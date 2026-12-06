import type { Review } from "@/features/products/types";

type ReviewStatus = "pending" | "published" | "rejected";

/** A review as the admin and its author see it (mirrors the `review` table). */
type CustomerReview = Review & {
  productId: string;
  /** `null` once the author's account is deleted. */
  userId: string | null;
  status: ReviewStatus;
  /** The author has a delivered order containing this product. */
  isVerifiedPurchase: boolean;
};

type ReviewInput = Pick<CustomerReview, "rating" | "title" | "body">;

type ListedReview = Review & { isVerifiedPurchase: boolean };

type ProductReviewSummary = {
  /** Published reviews, newest first. */
  reviews: ListedReview[];
  /** The product's cached average over all published reviews. */
  rating: number;
  reviewCount: number;
};

export type {
  CustomerReview,
  ListedReview,
  ProductReviewSummary,
  ReviewInput,
  ReviewStatus,
};
