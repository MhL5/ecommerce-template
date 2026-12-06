import type { ReviewInput, ReviewStatus } from "@/features/reviews/types";
import { orpc } from "@/lib/orpc/orpc";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

/** The signed-in user's review of a product (any status) and whether they bought it. */
function useOwnReview(productId: string, enabled = true) {
  const { data, isSuccess } = useQuery(
    orpc.reviews.mine.queryOptions({ input: { productId }, enabled }),
  );
  return {
    review: data?.review ?? undefined,
    isVerifiedPurchase: data?.isVerifiedPurchase ?? false,
    hydrated: isSuccess,
  };
}

function useSubmitReview() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const mutation = useMutation(
    orpc.reviews.submit.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: orpc.reviews.key() });
        // A replaced published review leaves the server-rendered list.
        router.refresh();
      },
    }),
  );
  return {
    submitReview: (productId: string, input: ReviewInput) =>
      mutation.mutateAsync({ productId, ...input }),
    isPending: mutation.isPending,
  };
}

/** The admin's moderation queue. */
function useAdminReviews() {
  const { data, isSuccess } = useQuery(orpc.admin.reviews.list.queryOptions());
  return { reviews: data ?? [], hydrated: isSuccess };
}

function useReviewModeration() {
  const queryClient = useQueryClient();
  const onSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: orpc.admin.reviews.key() });
    // Ratings on the product list change with what's published.
    void queryClient.invalidateQueries({ queryKey: orpc.admin.products.key() });
  };
  const setStatus = useMutation(
    orpc.admin.reviews.setStatus.mutationOptions({ onSuccess }),
  );
  const remove = useMutation(
    orpc.admin.reviews.delete.mutationOptions({ onSuccess }),
  );
  return {
    setReviewStatus: (id: string, status: ReviewStatus) =>
      setStatus.mutateAsync({ id, status }),
    deleteReview: (id: string) => remove.mutateAsync({ id }),
  };
}

export { useAdminReviews, useOwnReview, useReviewModeration, useSubmitReview };
