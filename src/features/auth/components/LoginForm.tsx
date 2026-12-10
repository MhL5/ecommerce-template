"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldGroup, FieldSeparator } from "@/components/ui/field";
import { Link } from "@/components/ui/link";
import { Spinner } from "@/components/ui/spinner";
import { TextField } from "@/components/ui/text-field";
import { toast } from "@/components/ui/toast";
import { AuthCardSkeleton } from "@/features/auth/components/AuthCardSkeleton";
import { PasswordField } from "@/features/auth/components/PasswordField";
import { SignedInNotice } from "@/features/auth/components/SignedInNotice";
import {
  type AuthResult,
  useAuthActions,
} from "@/features/auth/hooks/use-auth-actions";
import { useSession } from "@/features/auth/hooks/use-session";
import { formatMobile, hasDisplayName } from "@/features/auth/utils/identity";
import { loginHref, safeRedirect } from "@/features/auth/utils/redirect";
import {
  type FieldErrors,
  fieldErrors,
  mobileSchema,
  passwordSignInSchema,
  resetPasswordSchema,
  verificationCodeSchema,
} from "@/features/auth/utils/schema";
import { toPublicUser } from "@/features/auth/utils/user";
import { authClient } from "@/lib/authClient";
import { Alert02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { Route } from "next";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

/**
 * Seeded by `pnpm db:seed` (`src/prisma/seed/data/users.ts`). The demo
 * buttons sign in with the fake SMS provider's fixed code, so they only show
 * when there is one (development).
 */
const DEMO_MOBILES = {
  customer: "09121111111",
  admin: "09120000000",
} as const;

type Intent = "sign-in" | "sign-up";

/**
 * `code`: mobile → Verification Code (signs new numbers up).
 * `password`: mobile + password, no SMS.
 * `reset`: mobile → Verification Code + new password.
 */
type Method = "code" | "password" | "reset";

type Values = {
  name: string;
  mobile: string;
  code: string;
  password: string;
  confirmPassword: string;
};

const EMPTY: Values = {
  name: "",
  mobile: "",
  code: "",
  password: "",
  confirmPassword: "",
};

const COPY = {
  "sign-in": {
    title: "Sign in",
    description:
      "Enter your mobile number and we’ll text you a Verification Code.",
    submitCode: "Sign in",
  },
  "sign-up": {
    title: "Create an account",
    description:
      "Save your details for faster checkout and track every order. We’ll text a Verification Code to your mobile.",
    submitCode: "Create account",
  },
} satisfies Record<Intent, unknown>;

/**
 * Sign-in and sign-up by mobile number. Reads `?redirect=`, so the page
 * renders it inside Suspense.
 *
 * @param demoCode The fake SMS provider's fixed code, or `null`.
 */
function LoginForm({
  intent = "sign-in",
  demoCode,
}: {
  intent?: Intent;
  demoCode: string | null;
}) {
  const router = useRouter();
  const redirectTo = safeRedirect(useSearchParams().get("redirect"));
  const { user, hydrated } = useSession();
  const actions = useAuthActions();
  const [method, setMethod] = useState<Method>("code");
  // Whether the Verification Code was sent and the code field is showing.
  const [codeSent, setCodeSent] = useState(false);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Keep the form up while a successful sign-in is redirecting.
  const [done, setDone] = useState(false);

  if (!hydrated) return <AuthCardSkeleton />;
  if (user && !pending && !done) {
    return <SignedInNotice user={user} continueTo={redirectTo} />;
  }

  const copy = COPY[intent];

  function update(key: keyof Values, value: string) {
    setValues((previous) => ({ ...previous, [key]: value }));
    if (errors[key])
      setErrors((previous) => ({ ...previous, [key]: undefined }));
    setFormError(null);
  }

  function switchMethod(next: Method) {
    setMethod(next);
    setCodeSent(false);
    setValues((previous) => ({ ...EMPTY, mobile: previous.mobile }));
    setErrors({});
    setFormError(null);
    setNotice(null);
  }

  function showError(result: Extract<AuthResult, { ok: false }>) {
    if (result.field) setErrors({ [result.field]: result.error });
    else setFormError(result.error);
  }

  /**
   * Runs `action` with the button spinner and returns whether it succeeded.
   * The spinner stays on after a success, so a sign-in never flashes the
   * "already signed in" card before redirecting; steps that stay on the form
   * turn it off themselves.
   */
  async function run(action: () => Promise<AuthResult>) {
    setPending(true);
    setFormError(null);
    const result = await action();
    if (!result.ok) {
      setPending(false);
      showError(result);
    }
    return result.ok;
  }

  async function finish(name?: string) {
    setDone(true);
    const { data } = await authClient.getSession();
    let signedIn = data?.user ? toPublicUser(data.user) : null;
    // A name given on sign-up replaces the placeholder (the mobile number),
    // never a name the account already has.
    if (signedIn && name && !hasDisplayName(signedIn)) {
      await authClient.updateUser({ name });
      signedIn = { ...signedIn, name };
    }
    const firstName =
      signedIn && hasDisplayName(signedIn) ? signedIn.name.split(" ")[0] : null;
    toast.add({
      type: "success",
      title: firstName ? `Welcome, ${firstName}` : "You’re signed in",
    });
    const destination: Route =
      signedIn?.role === "admin" && redirectTo === "/account"
        ? "/admin"
        : redirectTo;
    router.replace(destination);
  }

  async function sendCode(resend = false) {
    const parsed = mobileSchema.safeParse({ mobile: values.mobile });
    if (!parsed.success) {
      setErrors(fieldErrors(mobileSchema, values) ?? {});
      return;
    }
    const mobile = parsed.data.mobile;
    const ok = await run(() =>
      method === "reset"
        ? actions.requestPasswordReset(mobile)
        : actions.sendCode(mobile),
    );
    if (!ok) return;
    setPending(false);
    setValues((previous) => ({ ...previous, mobile, code: "" }));
    setCodeSent(true);
    setNotice(
      `${resend ? "We sent a new code" : "We sent a code"} to ${formatMobile(mobile)}.`,
    );
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (method === "password") {
      const invalid = fieldErrors(passwordSignInSchema, values);
      if (invalid) return setErrors(invalid);
      const { mobile, password } = passwordSignInSchema.parse(values);
      if (await run(() => actions.signInWithPassword(mobile, password)))
        await finish();
      return;
    }

    if (!codeSent) return sendCode();

    if (method === "code") {
      const invalid = fieldErrors(verificationCodeSchema, values);
      if (invalid) return setErrors(invalid);
      const { code } = verificationCodeSchema.parse(values);
      if (await run(() => actions.verifyCode(values.mobile, code)))
        await finish(values.name.trim() || undefined);
      return;
    }

    // Password reset: set the new password, then sign in with it.
    const invalid = fieldErrors(resetPasswordSchema, values);
    if (invalid) return setErrors(invalid);
    const { code, password } = resetPasswordSchema.parse(values);
    const reset = await run(() =>
      actions.resetPassword({
        mobile: values.mobile,
        code,
        newPassword: password,
      }),
    );
    if (!reset) return;
    toast.add({ type: "success", title: "Password reset" });
    if (await run(() => actions.signInWithPassword(values.mobile, password)))
      await finish();
  }

  async function demoSignIn(mobile: string) {
    if (!demoCode) return;
    if (await run(() => actions.verifyCode(mobile, demoCode))) await finish();
  }

  const title =
    method === "password"
      ? "Sign in with password"
      : method === "reset"
        ? "Reset your password"
        : copy.title;
  const description =
    method === "password"
      ? "If you’ve set a password, you can sign in without a Verification Code."
      : method === "reset"
        ? "We’ll text a Verification Code to your mobile so you can choose a new password."
        : copy.description;
  const submitLabel =
    method === "password"
      ? "Sign in"
      : !codeSent
        ? "Send code"
        : method === "reset"
          ? "Reset password"
          : copy.submitCode;

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
          {formError && (
            <Alert variant="destructive">
              <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} />
              <AlertTitle>
                {method === "reset"
                  ? "Couldn’t reset your password"
                  : "Couldn’t sign you in"}
              </AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          <FieldGroup className="gap-5">
            {intent === "sign-up" && method === "code" && !codeSent && (
              <TextField
                name="name"
                idPrefix="auth"
                label="Full name (optional)"
                autoComplete="name"
                value={values.name}
                onChange={(event) => update("name", event.target.value)}
              />
            )}
            {codeSent && method !== "password" ? (
              <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
                <span aria-live="polite">{notice}</span>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0"
                  disabled={pending}
                  onClick={() => {
                    setCodeSent(false);
                    setNotice(null);
                    setErrors({});
                    setFormError(null);
                  }}
                >
                  Change number
                </Button>
              </div>
            ) : (
              <TextField
                name="mobile"
                idPrefix="auth"
                label="Mobile number"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0912 345 6789"
                dir="ltr"
                value={values.mobile}
                onChange={(event) => update("mobile", event.target.value)}
                error={errors.mobile}
              />
            )}
            {codeSent && method !== "password" && (
              <TextField
                name="code"
                idPrefix="auth"
                label="Verification Code"
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                autoFocus
                value={values.code}
                onChange={(event) => update("code", event.target.value)}
                error={errors.code}
              />
            )}
            {method === "password" && (
              <PasswordField
                id="auth-password"
                name="password"
                label="Password"
                autoComplete="current-password"
                value={values.password}
                onChange={(event) => update("password", event.target.value)}
                error={errors.password}
              />
            )}
            {method === "reset" && codeSent && (
              <>
                <PasswordField
                  id="auth-new-password"
                  name="password"
                  label="New password"
                  autoComplete="new-password"
                  value={values.password}
                  onChange={(event) => update("password", event.target.value)}
                  error={errors.password}
                  description="At least 8 characters, with a letter and a number."
                />
                <PasswordField
                  id="auth-confirm-password"
                  name="confirmPassword"
                  label="Confirm new password"
                  autoComplete="new-password"
                  value={values.confirmPassword}
                  onChange={(event) =>
                    update("confirmPassword", event.target.value)
                  }
                  error={errors.confirmPassword}
                />
              </>
            )}
          </FieldGroup>

          <div className="flex flex-col gap-3">
            <Button type="submit" size="lg" disabled={pending}>
              {pending && <Spinner data-icon="inline-start" />}
              {submitLabel}
            </Button>
            {codeSent && method !== "password" && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={() => void sendCode(true)}
              >
                Didn’t get it? Send a new code
              </Button>
            )}
            {method === "code" ? (
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => switchMethod("password")}
              >
                Sign in with password
              </Button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0"
                  disabled={pending}
                  onClick={() => switchMethod("code")}
                >
                  Use a Verification Code instead
                </Button>
                {method === "password" && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0"
                    disabled={pending}
                    onClick={() => switchMethod("reset")}
                  >
                    Forgot password?
                  </Button>
                )}
              </div>
            )}
          </div>

          {demoCode && (
            <>
              <FieldSeparator>Demo accounts</FieldSeparator>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => void demoSignIn(DEMO_MOBILES.customer)}
                >
                  Customer
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => void demoSignIn(DEMO_MOBILES.admin)}
                >
                  Admin
                </Button>
              </div>
            </>
          )}
        </form>
      </CardContent>
      <CardFooter className="justify-center border-t text-sm text-muted-foreground">
        {intent === "sign-in" ? (
          <>
            New here?&nbsp;
            <Link
              href={
                redirectTo === "/account"
                  ? "/register"
                  : (`/register?redirect=${encodeURIComponent(redirectTo)}` as Route)
              }
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?&nbsp;
            <Link
              href={
                redirectTo === "/account" ? "/login" : loginHref(redirectTo)
              }
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </>
        )}
      </CardFooter>
    </Card>
  );
}

export { LoginForm };
