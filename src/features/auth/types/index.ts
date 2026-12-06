/** Shop roles. Better Auth's admin plugin stores them as `admin` / `user`. */
type UserRole = "customer" | "admin";

/** What the UI is allowed to see about a user. */
type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
};

export type { PublicUser, UserRole };
