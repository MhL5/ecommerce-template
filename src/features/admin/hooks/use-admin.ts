import { orpc } from "@/lib/orpc/orpc";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "next/navigation";

/** Products the admin manages (everything not deleted). */
function useAdminProducts() {
  const { data, isSuccess } = useQuery(orpc.admin.products.list.queryOptions());
  return { products: data ?? [], hydrated: isSuccess };
}

/** Shop categories, for pickers and filters. */
function useCategories() {
  const { data } = useQuery(
    orpc.catalog.categories.queryOptions({ staleTime: 10 * 60_000 }),
  );
  return data ?? [];
}

/** Every account, for the customers page. */
function useAllUsers() {
  const { data, isSuccess } = useQuery(orpc.admin.users.list.queryOptions());
  return { users: data ?? [], hydrated: isSuccess };
}

/**
 * Product create / update / delete. Each refreshes the admin list and the
 * server-rendered shop pages.
 */
function useProductActions() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const onSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: orpc.admin.products.key() });
    void queryClient.invalidateQueries({ queryKey: orpc.catalog.key() });
    router.refresh();
  };
  const create = useMutation(
    orpc.admin.products.create.mutationOptions({ onSuccess }),
  );
  const update = useMutation(
    orpc.admin.products.update.mutationOptions({ onSuccess }),
  );
  const remove = useMutation(
    orpc.admin.products.delete.mutationOptions({ onSuccess }),
  );
  return {
    createProduct: create.mutateAsync,
    updateProduct: update.mutateAsync,
    deleteProduct: (id: string) => remove.mutateAsync({ id }),
    isPending: create.isPending || update.isPending || remove.isPending,
  };
}

export { useAdminProducts, useAllUsers, useCategories, useProductActions };
