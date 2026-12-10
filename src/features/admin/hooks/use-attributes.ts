import { orpc } from "@/lib/orpc/orpc";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

/** Shop-wide Attributes, for the Attributes page and the product form. */
function useAdminAttributes() {
  const { data, isSuccess } = useQuery(
    orpc.admin.attributes.list.queryOptions(),
  );
  return { attributes: data ?? [], hydrated: isSuccess };
}

/**
 * Attribute save / filterable switch / delete. Each refreshes the Attribute
 * list, the admin products (their values) and the server-rendered shop.
 */
function useAttributeActions() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const onSuccess = () => {
    void queryClient.invalidateQueries({
      queryKey: orpc.admin.attributes.key(),
    });
    void queryClient.invalidateQueries({ queryKey: orpc.admin.products.key() });
    void queryClient.invalidateQueries({ queryKey: orpc.catalog.key() });
    router.refresh();
  };
  const save = useMutation(
    orpc.admin.attributes.save.mutationOptions({ onSuccess }),
  );
  const setFilterable = useMutation(
    orpc.admin.attributes.setFilterable.mutationOptions({ onSuccess }),
  );
  const remove = useMutation(
    orpc.admin.attributes.delete.mutationOptions({ onSuccess }),
  );
  return {
    saveAttribute: save.mutateAsync,
    setAttributeFilterable: (id: string, isFilterable: boolean) =>
      setFilterable.mutateAsync({ id, isFilterable }),
    deleteAttribute: (id: string) => remove.mutateAsync({ id }),
    isPending: save.isPending,
  };
}

export { useAdminAttributes, useAttributeActions };
