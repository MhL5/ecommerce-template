import {
  imageFileProblem,
  isImageContentType,
} from "@/features/admin/utils/product-images";
import { orpc } from "@/lib/orpc/orpc";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

/**
 * Product image upload and gallery changes. Uploading signs a URL, then the
 * browser sends the file straight to the bucket; `addImage` records it on a
 * saved Product. Gallery changes refresh the admin list and the shop.
 */
function useProductImageActions() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const onSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: orpc.admin.products.key() });
    void queryClient.invalidateQueries({ queryKey: orpc.catalog.key() });
    router.refresh();
  };
  const presign = useMutation(
    orpc.admin.products.images.presign.mutationOptions(),
  );
  const add = useMutation(
    orpc.admin.products.images.add.mutationOptions({ onSuccess }),
  );
  const reorder = useMutation(
    orpc.admin.products.images.reorder.mutationOptions({ onSuccess }),
  );
  const setCover = useMutation(
    orpc.admin.products.images.setCover.mutationOptions({ onSuccess }),
  );
  const setAlt = useMutation(
    orpc.admin.products.images.setAlt.mutationOptions({ onSuccess }),
  );
  const remove = useMutation(
    orpc.admin.products.images.delete.mutationOptions({ onSuccess }),
  );

  /** Sends `file` to the bucket; returns its key and public URL. */
  async function uploadImage(file: File, productId: string | null) {
    const problem = imageFileProblem(file);
    if (problem || !isImageContentType(file.type))
      throw new Error(problem ?? "Unsupported file");
    const upload = await presign.mutateAsync({
      ...(productId ? { productId } : {}),
      contentType: file.type,
      size: file.size,
    });
    const response = await fetch(upload.uploadUrl, {
      method: "PUT",
      body: file,
      headers: upload.headers,
    });
    if (!response.ok)
      throw new Error(`The upload failed (${response.status}). Try again.`);
    return { key: upload.key, url: upload.url };
  }

  return {
    uploadImage,
    addImage: add.mutateAsync,
    reorderImages: reorder.mutateAsync,
    setCover: (id: string) => setCover.mutateAsync({ id }),
    setAlt: setAlt.mutateAsync,
    deleteImage: (id: string) => remove.mutateAsync({ id }),
  };
}

export {
  useAdminProducts,
  useAllUsers,
  useCategories,
  useProductActions,
  useProductImageActions,
};
