import { authClient } from "@/lib/authClient";
import { useQueryClient } from "@tanstack/react-query";

type AuthResult =
  { ok: true } | { ok: false; error: string; field?: "email" | "password" };

/** Better Auth error codes → what the forms show. */
function toAuthError(error: {
  code?: string | undefined;
  message?: string | undefined;
}): Extract<AuthResult, { ok: false }> {
  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return { ok: false, error: "Email or password is incorrect." };
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return {
        ok: false,
        field: "email",
        error: "An account with this email already exists.",
      };
    case "INVALID_PASSWORD":
      return {
        ok: false,
        field: "password",
        error: "Your current password is incorrect.",
      };
    case "BANNED_USER":
      return { ok: false, error: "This account has been suspended." };
    default:
      return {
        ok: false,
        error: error.message || "Something went wrong. Please try again.",
      };
  }
}

/**
 * Sign-in, sign-up, sign-out and account changes through Better Auth. Every
 * session change drops cached per-user data (cart, wishlist, orders, …) so
 * it's fetched again for the new session.
 */
function useAuthActions() {
  const queryClient = useQueryClient();

  async function afterSessionChange() {
    await queryClient.resetQueries();
  }

  async function login(email: string, password: string): Promise<AuthResult> {
    const { error } = await authClient.signIn.email({ email, password });
    if (error) return toAuthError(error);
    await afterSessionChange();
    return { ok: true };
  }

  async function register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<AuthResult> {
    const { error } = await authClient.signUp.email({
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      password: input.password,
    });
    if (error) return toAuthError(error);
    await afterSessionChange();
    return { ok: true };
  }

  async function logout() {
    await authClient.signOut();
    await afterSessionChange();
  }

  async function updateProfile(profile: { name: string }): Promise<AuthResult> {
    const { error } = await authClient.updateUser({
      name: profile.name.trim(),
    });
    return error ? toAuthError(error) : { ok: true };
  }

  async function changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<AuthResult> {
    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });
    return error ? toAuthError(error) : { ok: true };
  }

  return { login, register, logout, updateProfile, changePassword };
}

export { useAuthActions, type AuthResult };
