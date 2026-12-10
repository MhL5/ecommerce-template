/** Shop roles. Better Auth's admin plugin stores them as `admin` / `user`. */
type UserRole = "customer" | "admin";

/** What the UI is allowed to see about a user. */
type PublicUser = {
  id: string;
  /** The mobile number until the Customer gives a name (see `hasDisplayName`). */
  name: string;
  /** `09XXXXXXXXX`; the account's identity. `null` only for legacy accounts. */
  mobile: string | null;
  /** The optional profile email; never the placeholder. */
  email: string | null;
  role: UserRole;
  createdAt: string;
};

export type { PublicUser, UserRole };
