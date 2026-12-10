import { orpc } from "@/lib/orpc/orpc";
import { useQuery } from "@tanstack/react-query";

/** Whether the signed-in user has a password; `undefined` while loading. */
function usePasswordStatus(enabled = true) {
  const { data } = useQuery(orpc.account.security.queryOptions({ enabled }));
  return { hasPassword: data?.hasPassword };
}

export { usePasswordStatus };
