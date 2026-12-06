import type { AddressInput } from "@/features/addresses/types";
import { orpc } from "@/lib/orpc/orpc";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

/** The signed-in user's saved addresses, default first, then oldest first. */
function useAddresses(enabled = true) {
  const { data, isSuccess } = useQuery(
    orpc.addresses.list.queryOptions({ enabled }),
  );
  return { addresses: data ?? [], hydrated: isSuccess };
}

function useAddressActions() {
  const queryClient = useQueryClient();
  const onSuccess = () =>
    queryClient.invalidateQueries({ queryKey: orpc.addresses.key() });

  const save = useMutation(orpc.addresses.save.mutationOptions({ onSuccess }));
  const remove = useMutation(
    orpc.addresses.delete.mutationOptions({ onSuccess }),
  );
  const setDefault = useMutation(
    orpc.addresses.setDefault.mutationOptions({ onSuccess }),
  );

  return {
    /** Adds an address, or updates it when `id` is given. */
    saveAddress: (input: AddressInput, id?: string) =>
      save.mutateAsync(id ? { ...input, id } : input),
    deleteAddress: (id: string) => remove.mutateAsync({ id }),
    setDefaultAddress: (id: string) => setDefault.mutateAsync({ id }),
    isPending: save.isPending || remove.isPending || setDefault.isPending,
  };
}

export { useAddressActions, useAddresses };
