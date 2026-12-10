"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { usePasswordStatus } from "@/features/account/hooks/use-password-status";
import { PasswordField } from "@/features/auth/components/PasswordField";
import { useAuthActions } from "@/features/auth/hooks/use-auth-actions";
import {
  type FieldErrors,
  changePasswordSchema,
  fieldErrors,
  setPasswordSchema,
} from "@/features/auth/utils/schema";
import { type ReactElement, useState } from "react";

type Values = {
  currentPassword: string;
  password: string;
  confirmPassword: string;
};

const EMPTY: Values = {
  currentPassword: "",
  password: "",
  confirmPassword: "",
};

/**
 * Sets the optional password (accounts start without one) or changes it.
 * A password lets the Customer sign in when SMS is slow or down.
 *
 * @param trigger Replaces the default "Set password" / "Change password" button.
 */
function PasswordDialog({ trigger }: { trigger?: ReactElement }) {
  const { hasPassword } = usePasswordStatus();
  const { changePassword, setPassword } = useAuthActions();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [pending, setPending] = useState(false);
  // Fixed when the dialog opens, so setting a password doesn't flip the form.
  const [mode, setMode] = useState<"set" | "change">("set");

  function update(key: keyof Values, value: string) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const invalid =
      mode === "change"
        ? fieldErrors(changePasswordSchema, values)
        : fieldErrors(setPasswordSchema, values);
    if (invalid) {
      setErrors(invalid);
      return;
    }
    setPending(true);
    const result =
      mode === "change"
        ? await changePassword(values.currentPassword, values.password)
        : await setPassword(values.password);
    setPending(false);
    if (!result.ok) {
      // A wrong current password belongs on its field; anything else is a toast.
      if (result.field === "password" && mode === "change") {
        setErrors({ currentPassword: result.error });
      } else {
        toast.add({
          type: "error",
          title:
            mode === "change"
              ? "Couldn’t change your password"
              : "Couldn’t set your password",
          description: result.error,
        });
      }
      return;
    }
    setOpen(false);
    toast.add(
      mode === "change"
        ? {
            type: "success",
            title: "Password changed",
            description: "Your other devices have been signed out.",
          }
        : {
            type: "success",
            title: "Password set",
            description:
              "You can now sign in with your mobile number and password.",
          },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (next) {
          setMode(hasPassword ? "change" : "set");
          setValues(EMPTY);
          setErrors({});
        }
      }}
    >
      <DialogTrigger
        disabled={hasPassword === undefined}
        render={trigger ?? <Button size="sm" variant="outline" />}
      >
        {trigger ? undefined : hasPassword ? "Change password" : "Set password"}
      </DialogTrigger>
      <DialogContent>
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>
              {mode === "change" ? "Change password" : "Set a password"}
            </DialogTitle>
            <DialogDescription>
              {mode === "change"
                ? "You’ll use the new password next time you sign in."
                : "Optional. With a password you can sign in without waiting for a Verification Code."}
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="gap-5">
            {mode === "change" && (
              <PasswordField
                id="current-password"
                label="Current password"
                autoComplete="current-password"
                value={values.currentPassword}
                onChange={(event) =>
                  update("currentPassword", event.target.value)
                }
                error={errors.currentPassword}
              />
            )}
            <PasswordField
              id="new-password"
              label={mode === "change" ? "New password" : "Password"}
              autoComplete="new-password"
              value={values.password}
              onChange={(event) => update("password", event.target.value)}
              error={errors.password}
              description="At least 8 characters, with a letter and a number."
            />
            <PasswordField
              id="confirm-new-password"
              label={
                mode === "change" ? "Confirm new password" : "Confirm password"
              }
              autoComplete="new-password"
              value={values.confirmPassword}
              onChange={(event) =>
                update("confirmPassword", event.target.value)
              }
              error={errors.confirmPassword}
            />
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Spinner data-icon="inline-start" />}
              {pending
                ? "Saving…"
                : mode === "change"
                  ? "Update password"
                  : "Set password"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export { PasswordDialog };
