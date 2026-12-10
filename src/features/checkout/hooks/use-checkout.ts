import type { DiscountCodeInput } from "@/features/checkout/types";
import { orpc } from "@/lib/orpc/orpc";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/** Shipping methods on offer, in display order. */
function useShippingMethods() {
  const { data, isSuccess } = useQuery(
    orpc.checkout.shippingMethods.queryOptions({ staleTime: 10 * 60_000 }),
  );
  return { methods: data ?? [], hydrated: isSuccess };
}

/**
 * Checks a promo code against a subtotal and the shopper's past uses (a Guest
 * by `email`); resolves to `{ ok, discount | error }`.
 */
function useValidateDiscount() {
  const mutation = useMutation(
    orpc.checkout.validateDiscount.mutationOptions(),
  );
  return {
    validateDiscount: (code: string, subtotal: number, email?: string) =>
      mutation.mutateAsync({ code, subtotal, ...(email ? { email } : {}) }),
    isPending: mutation.isPending,
  };
}

/**
 * Places the order (Pending Payment) and resolves to `{ order, redirectUrl }`;
 * send the shopper to `redirectUrl` to pay. The cart query is emptied.
 */
function usePlaceOrder() {
  const queryClient = useQueryClient();
  return useMutation(
    orpc.checkout.placeOrder.mutationOptions({
      onSuccess: ({ order }) => {
        queryClient.setQueryData(orpc.cart.get.queryKey(), {
          items: [],
          count: 0,
          subtotal: 0,
        });
        queryClient.setQueryData(
          orpc.orders.byId.queryKey({ input: { id: order.id } }),
          order,
        );
        void queryClient.invalidateQueries({ queryKey: orpc.orders.key() });
      },
    }),
  );
}

/**
 * "Pay now" for a Pending Payment order: resolves to `{ redirectUrl }`, the
 * gateway to send the shopper to.
 */
function usePayOrder() {
  const mutation = useMutation(orpc.checkout.payOrder.mutationOptions());
  return {
    payOrder: (id: string) => mutation.mutateAsync({ id }),
    isPending: mutation.isPending,
  };
}

/** Every promo code, for the admin. */
function useDiscountCodes() {
  const { data, isSuccess } = useQuery(
    orpc.admin.discounts.list.queryOptions(),
  );
  return { codes: data ?? [], hydrated: isSuccess };
}

function useDiscountActions() {
  const queryClient = useQueryClient();
  const onSuccess = () =>
    queryClient.invalidateQueries({ queryKey: orpc.admin.discounts.key() });
  const save = useMutation(
    orpc.admin.discounts.save.mutationOptions({ onSuccess }),
  );
  const setActive = useMutation(
    orpc.admin.discounts.setActive.mutationOptions({ onSuccess }),
  );
  const remove = useMutation(
    orpc.admin.discounts.delete.mutationOptions({ onSuccess }),
  );
  return {
    /** Adds a code, or updates it when `id` is given. Rejects with CONFLICT for duplicates. */
    saveDiscountCode: (input: DiscountCodeInput, id?: string) => {
      const { minSubtotal, ...rest } = input;
      return save.mutateAsync({
        ...rest,
        ...(minSubtotal !== undefined ? { minSubtotal } : {}),
        ...(id ? { id } : {}),
      });
    },
    setDiscountActive: (id: string, isActive: boolean) =>
      setActive.mutateAsync({ id, isActive }),
    deleteDiscountCode: (id: string) => remove.mutateAsync({ id }),
    isPending: save.isPending,
  };
}

export {
  useDiscountActions,
  useDiscountCodes,
  usePayOrder,
  usePlaceOrder,
  useShippingMethods,
  useValidateDiscount,
};
