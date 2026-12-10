import type {
  AdminBrandInput,
  AdminCategoryInput,
  AdminShippingMethodInput,
} from "@/features/admin/types";
import type { MoveDirection } from "@/features/admin/utils/reorder";
import { orpc } from "@/lib/orpc/orpc";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

/**
 * After a change: refresh the admin list, the shop's cached reads the admin
 * also uses (category pickers, checkout methods) and the server-rendered page.
 */
function useRefreshAfter(queryKeys: readonly (readonly unknown[])[]) {
  const queryClient = useQueryClient();
  const router = useRouter();
  return () => {
    for (const queryKey of queryKeys)
      void queryClient.invalidateQueries({ queryKey });
    router.refresh();
  };
}

/** Every category in shop order, for the admin. */
function useAdminCategories() {
  const { data, isSuccess } = useQuery(
    orpc.admin.categories.list.queryOptions(),
  );
  return { categories: data ?? [], hydrated: isSuccess };
}

function useCategoryActions() {
  const onSuccess = useRefreshAfter([
    orpc.admin.categories.key(),
    orpc.admin.products.key(),
    orpc.catalog.key(),
  ]);
  const save = useMutation(
    orpc.admin.categories.save.mutationOptions({ onSuccess }),
  );
  const move = useMutation(
    orpc.admin.categories.move.mutationOptions({ onSuccess }),
  );
  const remove = useMutation(
    orpc.admin.categories.delete.mutationOptions({ onSuccess }),
  );
  return {
    /** Rejects with CONFLICT when the slug is taken. */
    saveCategory: (input: AdminCategoryInput, id?: string) =>
      save.mutateAsync({ ...input, ...(id ? { id } : {}) }),
    moveCategory: (id: string, direction: MoveDirection) =>
      move.mutateAsync({ id, direction }),
    /** Rejects with CONFLICT while products use it. */
    deleteCategory: (id: string) => remove.mutateAsync({ id }),
    isPending: save.isPending,
    isMoving: move.isPending,
  };
}

/** Every brand A–Z, for the admin. */
function useAdminBrands() {
  const { data, isSuccess } = useQuery(orpc.admin.brands.list.queryOptions());
  return { brands: data ?? [], hydrated: isSuccess };
}

function useBrandActions() {
  const onSuccess = useRefreshAfter([
    orpc.admin.brands.key(),
    orpc.admin.products.key(),
    orpc.catalog.key(),
  ]);
  const save = useMutation(
    orpc.admin.brands.save.mutationOptions({ onSuccess }),
  );
  const remove = useMutation(
    orpc.admin.brands.delete.mutationOptions({ onSuccess }),
  );
  return {
    /** Rejects with CONFLICT when the slug is taken. */
    saveBrand: (input: AdminBrandInput, id?: string) =>
      save.mutateAsync({ ...input, ...(id ? { id } : {}) }),
    /** Rejects with CONFLICT while products use it. */
    deleteBrand: (id: string) => remove.mutateAsync({ id }),
    isPending: save.isPending,
  };
}

/** Every Shipping Method in checkout order, for the admin. */
function useAdminShippingMethods() {
  const { data, isSuccess } = useQuery(
    orpc.admin.shippingMethods.list.queryOptions(),
  );
  return { methods: data ?? [], hydrated: isSuccess };
}

function useShippingMethodActions() {
  const onSuccess = useRefreshAfter([
    orpc.admin.shippingMethods.key(),
    orpc.checkout.shippingMethods.key(),
  ]);
  const save = useMutation(
    orpc.admin.shippingMethods.save.mutationOptions({ onSuccess }),
  );
  const setActive = useMutation(
    orpc.admin.shippingMethods.setActive.mutationOptions({ onSuccess }),
  );
  const move = useMutation(
    orpc.admin.shippingMethods.move.mutationOptions({ onSuccess }),
  );
  const remove = useMutation(
    orpc.admin.shippingMethods.delete.mutationOptions({ onSuccess }),
  );
  return {
    /** Rejects with CONFLICT when the code is taken on create. */
    saveShippingMethod: (input: AdminShippingMethodInput, id?: string) =>
      save.mutateAsync({ ...input, ...(id ? { id } : {}) }),
    /** Rejects with CONFLICT when it would leave no active method. */
    setShippingMethodActive: (id: string, isActive: boolean) =>
      setActive.mutateAsync({ id, isActive }),
    moveShippingMethod: (id: string, direction: MoveDirection) =>
      move.mutateAsync({ id, direction }),
    /** Resolves `{ deleted: false }` when Orders use it and it was deactivated. */
    deleteShippingMethod: (id: string) => remove.mutateAsync({ id }),
    isPending: save.isPending,
    isMoving: move.isPending,
  };
}

export {
  useAdminBrands,
  useAdminCategories,
  useAdminShippingMethods,
  useBrandActions,
  useCategoryActions,
  useShippingMethodActions,
};
