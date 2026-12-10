import { authClient } from "@/lib/authClient";
import { client, orpc } from "@/lib/orpc/orpc";
import { useQueryClient } from "@tanstack/react-query";

type AuthErrorField = "mobile" | "code" | "password";

type AuthResult =
  { ok: true } | { ok: false; error: string; field?: AuthErrorField };

/** Better Auth error codes → what the forms show. Never says "OTP". */
function toAuthError(error: {
  code?: string | undefined;
  message?: string | undefined;
}): Extract<AuthResult, { ok: false }> {
  switch (error.code) {
    case "INVALID_PHONE_NUMBER":
      return {
        ok: false,
        field: "mobile",
        error: "Enter a mobile number like 0912 345 6789.",
      };
    case "INVALID_PHONE_NUMBER_OR_PASSWORD":
    case "UNEXPECTED_ERROR":
      return { ok: false, error: "Mobile number or password is incorrect." };
    case "INVALID_OTP":
      return {
        ok: false,
        field: "code",
        error: "That code isn’t right. Check the SMS and try again.",
      };
    case "OTP_EXPIRED":
    case "OTP_NOT_FOUND":
      return {
        ok: false,
        field: "code",
        error: "That code has expired. Ask for a new one.",
      };
    case "TOO_MANY_ATTEMPTS":
      return {
        ok: false,
        field: "code",
        error: "Too many wrong codes. Ask for a new one.",
      };
    case "INVALID_PASSWORD":
      return {
        ok: false,
        field: "password",
        error: "Your current password is incorrect.",
      };
    case "PASSWORD_TOO_SHORT":
      return {
        ok: false,
        field: "password",
        error: "Use at least 8 characters.",
      };
    case "BANNED_USER":
      return { ok: false, error: "This account has been suspended." };
    default:
      // Includes VERIFICATION_CODE_RATE_LIMITED, whose message says how long to wait.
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
 *
 * Mobile numbers can be in any form `normalizeIranMobile` accepts; the server
 * normalises them again.
 */
function useAuthActions() {
  const queryClient = useQueryClient();

  async function afterSessionChange() {
    await queryClient.resetQueries();
  }

  /** Texts a Verification Code for sign-in or sign-up. */
  async function sendCode(mobile: string): Promise<AuthResult> {
    const { error } = await authClient.phoneNumber.sendOtp({
      phoneNumber: mobile,
    });
    return error ? toAuthError(error) : { ok: true };
  }

  /** Signs in with a Verification Code; a new number becomes a new Customer. */
  async function verifyCode(mobile: string, code: string): Promise<AuthResult> {
    const { error } = await authClient.phoneNumber.verify({
      phoneNumber: mobile,
      code,
    });
    if (error) return toAuthError(error);
    await afterSessionChange();
    return { ok: true };
  }

  async function signInWithPassword(
    mobile: string,
    password: string,
  ): Promise<AuthResult> {
    const { error } = await authClient.signIn.phoneNumber({
      phoneNumber: mobile,
      password,
    });
    if (error) return toAuthError(error);
    await afterSessionChange();
    return { ok: true };
  }

  /** Texts a Verification Code for a password reset. */
  async function requestPasswordReset(mobile: string): Promise<AuthResult> {
    const { error } = await authClient.phoneNumber.requestPasswordReset({
      phoneNumber: mobile,
    });
    return error ? toAuthError(error) : { ok: true };
  }

  async function resetPassword(input: {
    mobile: string;
    code: string;
    newPassword: string;
  }): Promise<AuthResult> {
    const { error } = await authClient.phoneNumber.resetPassword({
      phoneNumber: input.mobile,
      otp: input.code,
      newPassword: input.newPassword,
    });
    return error ? toAuthError(error) : { ok: true };
  }

  async function logout() {
    await authClient.signOut();
    await afterSessionChange();
  }

  /** Name and optional email (empty clears it). */
  async function updateProfile(profile: {
    name: string;
    email: string;
  }): Promise<AuthResult> {
    try {
      await client.account.updateProfile(profile);
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error && error.message
            ? error.message
            : "Something went wrong. Please try again.",
      };
    }
    // The session holds the user's name and email.
    authClient.$store.notify("$sessionSignal");
    return { ok: true };
  }

  /** A first password for an account that has none. */
  async function setPassword(newPassword: string): Promise<AuthResult> {
    try {
      await client.account.setPassword({ newPassword });
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error && error.message
            ? error.message
            : "Something went wrong. Please try again.",
      };
    }
    await queryClient.invalidateQueries({
      queryKey: orpc.account.security.key(),
    });
    return { ok: true };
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

  return {
    sendCode,
    verifyCode,
    signInWithPassword,
    requestPasswordReset,
    resetPassword,
    logout,
    updateProfile,
    setPassword,
    changePassword,
  };
}

export { toAuthError, useAuthActions, type AuthResult };
