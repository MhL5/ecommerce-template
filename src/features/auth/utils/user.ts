import type { PublicUser } from "@/features/auth/types";
import {
  formatMobile,
  hasDisplayName,
  profileEmail,
} from "@/features/auth/utils/identity";

/** Any Better Auth user shape (server row or client session) as the UI sees it. */
function toPublicUser(user: {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string | null | undefined;
  role?: string | null | undefined;
  createdAt: Date | string;
}): PublicUser {
  return {
    id: user.id,
    name: user.name,
    mobile: user.phoneNumber ?? null,
    email: profileEmail(user.email),
    role: user.role === "admin" ? "admin" : "customer",
    createdAt:
      typeof user.createdAt === "string"
        ? user.createdAt
        : user.createdAt.toISOString(),
  };
}

/** How the UI names a user: their name, or their mobile number until they give one. */
function displayName(user: Pick<PublicUser, "name" | "mobile">) {
  return !hasDisplayName(user) && user.mobile
    ? formatMobile(user.mobile)
    : user.name;
}

/** The line under a user's name: their mobile number, else their email. */
function contactLine(user: Pick<PublicUser, "mobile" | "email">) {
  return user.mobile ? formatMobile(user.mobile) : (user.email ?? "");
}

export { contactLine, displayName, toPublicUser };
