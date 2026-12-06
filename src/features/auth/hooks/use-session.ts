import { toPublicUser } from "@/features/auth/utils/user";
import { authClient } from "@/lib/authClient";

/**
 * Current user from the Better Auth session, plus a `hydrated` flag that is
 * false until the session has loaded. Wait for `hydrated` before redirecting
 * anyone.
 */
function useSession() {
  const { data, isPending } = authClient.useSession();
  const user = data?.user ? toPublicUser(data.user) : null;
  return { user, hydrated: !isPending, isAdmin: user?.role === "admin" };
}

export { useSession };
