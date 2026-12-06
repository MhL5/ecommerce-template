import type { PublicUser } from "@/features/auth/types";

/** Any Better Auth user shape (server row or client session) as the UI sees it. */
function toPublicUser(user: {
  id: string;
  name: string;
  email: string;
  role?: string | null | undefined;
  createdAt: Date | string;
}): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role === "admin" ? "admin" : "customer",
    createdAt:
      typeof user.createdAt === "string"
        ? user.createdAt
        : user.createdAt.toISOString(),
  };
}

export { toPublicUser };
