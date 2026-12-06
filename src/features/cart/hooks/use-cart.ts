import type { Cart, CartLineKey } from "@/features/cart/types";
import { useHydrated } from "@/hooks/use-hydrated";
import { orpc } from "@/lib/orpc/orpc";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const EMPTY_CART: Cart = { items: [], count: 0, subtotal: 0 };

/**
 * The shopper's cart from the API. `hydrated` is false until it has loaded,
 * when the cart reads as empty. It also stays false on the hydration render,
 * which must match the server even if the cart is already cached.
 */
function useCart() {
  const mounted = useHydrated();
  const { data, isSuccess } = useQuery(orpc.cart.get.queryOptions());
  return { ...(data ?? EMPTY_CART), hydrated: mounted && isSuccess };
}

/** Quantity of one product (variant) currently in the cart. */
function useCartQuantity({ productId, variantId }: CartLineKey) {
  const { items } = useCart();
  return (
    items.find(
      (item) => item.productId === productId && item.variantId === variantId,
    )?.quantity ?? 0
  );
}

/**
 * Cart changes. Each mutation returns the new cart, which replaces the
 * cached one, so every cart view updates without refetching.
 */
function useCartActions() {
  const queryClient = useQueryClient();
  const setCart = (cart: Cart) =>
    queryClient.setQueryData(orpc.cart.get.queryKey(), cart);

  const add = useMutation(
    orpc.cart.add.mutationOptions({ onSuccess: ({ cart }) => setCart(cart) }),
  );
  const setQuantity = useMutation(
    orpc.cart.setQuantity.mutationOptions({ onSuccess: setCart }),
  );
  const remove = useMutation(
    orpc.cart.remove.mutationOptions({ onSuccess: setCart }),
  );
  const clear = useMutation(
    orpc.cart.clear.mutationOptions({ onSuccess: setCart }),
  );

  return {
    /** Resolves to how many units were actually added (0 if none fit). */
    addToCart: async (key: CartLineKey, quantity = 1) =>
      (await add.mutateAsync({ ...key, quantity })).added,
    /** 0 or less removes the line. */
    setCartQuantity: (key: CartLineKey, quantity: number) =>
      setQuantity.mutateAsync({ ...key, quantity: Math.max(0, quantity) }),
    removeFromCart: (key: CartLineKey) => remove.mutateAsync(key),
    clearCart: () => clear.mutateAsync(),
    isPending:
      add.isPending ||
      setQuantity.isPending ||
      remove.isPending ||
      clear.isPending,
  };
}

export { useCart, useCartActions, useCartQuantity };
