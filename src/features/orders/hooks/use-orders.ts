import type { ManualOrderStatus, Order } from "@/features/orders/types";
import { orpc } from "@/lib/orpc/orpc";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/** The signed-in user's orders, newest first. Pass `false` while signed out. */
function useUserOrders(enabled = true) {
  const { data, isSuccess } = useQuery(
    orpc.orders.mine.queryOptions({ enabled }),
  );
  return { orders: data ?? [], hydrated: isSuccess };
}

/** One order (own, guest, or any for admins); `undefined` while loading or when missing. */
function useOrder(id: string | null) {
  const { data, isPending, isError } = useQuery(
    orpc.orders.byId.queryOptions({
      input: { id: id ?? "" },
      enabled: !!id,
      retry: false,
    }),
  );
  return { order: data, hydrated: !id || !isPending || isError };
}

/** Every order, for the admin. */
function useAllOrders() {
  const { data, isSuccess } = useQuery(orpc.admin.orders.list.queryOptions());
  return { orders: data ?? [], hydrated: isSuccess };
}

/** Keeps every cached order view in step after a status change. */
function useOrderUpdated() {
  const queryClient = useQueryClient();
  return (order: Order) => {
    queryClient.setQueryData(
      orpc.orders.byId.queryKey({ input: { id: order.id } }),
      order,
    );
    void queryClient.invalidateQueries({ queryKey: orpc.orders.key() });
    void queryClient.invalidateQueries({ queryKey: orpc.admin.orders.key() });
    void queryClient.invalidateQueries({ queryKey: orpc.admin.products.key() });
  };
}

/** A shopper cancels their own processing order. */
function useCancelOrder() {
  const onUpdated = useOrderUpdated();
  const mutation = useMutation(
    orpc.orders.cancel.mutationOptions({ onSuccess: onUpdated }),
  );
  return {
    cancelOrder: (id: string) => mutation.mutateAsync({ id }),
    isPending: mutation.isPending,
  };
}

/** What shipping (`trackingCode`, `deliveryCompany`) or refunding (`note`) records. */
type StatusDetails = {
  trackingCode?: string;
  deliveryCompany?: string;
  note?: string;
};

/** The admin moves an order along its status flow. */
function useSetOrderStatus() {
  const onUpdated = useOrderUpdated();
  const mutation = useMutation(
    orpc.admin.orders.setStatus.mutationOptions({ onSuccess: onUpdated }),
  );
  return {
    setOrderStatus: (
      id: string,
      status: ManualOrderStatus,
      details: StatusDetails = {},
    ) => mutation.mutateAsync({ id, status, ...details }),
    isPending: mutation.isPending,
  };
}

export {
  useAllOrders,
  useCancelOrder,
  useOrder,
  useSetOrderStatus,
  useUserOrders,
};
