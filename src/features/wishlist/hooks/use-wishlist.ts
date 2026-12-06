import { useSession } from "@/features/auth/hooks/use-session";
import { orpc } from "@/lib/orpc/orpc";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/**
 * Saved products, newest first. The wishlist belongs to an account, so it's
 * empty (and `signedIn` false) for visitors.
 */
function useWishlist() {
  const { user, hydrated: sessionLoaded } = useSession();
  const { data, isSuccess } = useQuery(
    orpc.wishlist.list.queryOptions({ enabled: !!user }),
  );
  const products = data ?? [];
  return {
    products,
    count: products.length,
    signedIn: !!user,
    hydrated: sessionLoaded && (!user || isSuccess),
  };
}

function useWishlistIds() {
  const { user } = useSession();
  const { data } = useQuery(
    orpc.wishlist.ids.queryOptions({ enabled: !!user }),
  );
  return data ?? [];
}

function useIsWishlisted(productId: string) {
  return useWishlistIds().includes(productId);
}

/** Adds or removes a product; resolves to whether it's saved afterwards. */
function useToggleWishlist() {
  const queryClient = useQueryClient();
  const mutation = useMutation(
    orpc.wishlist.toggle.mutationOptions({
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: orpc.wishlist.key() }),
    }),
  );
  return {
    toggleWishlist: async (productId: string) =>
      (await mutation.mutateAsync({ productId })).saved,
    isPending: mutation.isPending,
  };
}

function useClearWishlist() {
  const queryClient = useQueryClient();
  const mutation = useMutation(
    orpc.wishlist.clear.mutationOptions({
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: orpc.wishlist.key() }),
    }),
  );
  return () => mutation.mutateAsync();
}

export {
  useClearWishlist,
  useIsWishlisted,
  useToggleWishlist,
  useWishlist,
  useWishlistIds,
};
