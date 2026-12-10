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
import { TextField } from "@/components/ui/text-field";
import { toast } from "@/components/ui/toast";
import { useAuthActions } from "@/features/auth/hooks/use-auth-actions";
import type { PublicUser } from "@/features/auth/types";
import { formatMobile, hasDisplayName } from "@/features/auth/utils/identity";
import {
  type FieldErrors,
  fieldErrors,
  profileSchema,
} from "@/features/auth/utils/schema";
import { useState } from "react";

type Values = { name: string; email: string };

function savedValues(user: PublicUser): Values {
  return {
    // A new account is named after its mobile number; start empty instead.
    name: hasDisplayName(user) ? user.name : "",
    email: user.email ?? "",
  };
}

function EditProfileDialog({ user }: { user: PublicUser }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(() => savedValues(user));
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [pending, setPending] = useState(false);
  const { updateProfile } = useAuthActions();

  function update(key: keyof Values, value: string) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        // Start from the saved profile each time the dialog opens.
        if (next) {
          setValues(savedValues(user));
          setErrors({});
        }
      }}
    >
      <DialogTrigger render={<Button size="sm" variant="outline" />}>
        Edit profile
      </DialogTrigger>
      <DialogContent>
        <form
          noValidate
          className="flex flex-col gap-6"
          onSubmit={async (event) => {
            event.preventDefault();
            const invalid = fieldErrors(profileSchema, values);
            if (invalid) {
              setErrors(invalid);
              return;
            }
            setPending(true);
            const result = await updateProfile(profileSchema.parse(values));
            setPending(false);
            if (!result.ok) {
              setErrors({ email: result.error });
              return;
            }
            setOpen(false);
            toast.add({ type: "success", title: "Profile updated" });
          }}
        >
          <DialogHeader>
            <DialogTitle>Edit profile</DialogTitle>
            <DialogDescription>
              Your name appears on orders and in the header.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="gap-5">
            <TextField
              name="name"
              idPrefix="profile"
              label="Full name"
              autoComplete="name"
              value={values.name}
              onChange={(event) => update("name", event.target.value)}
              error={errors.name}
            />
            <TextField
              name="email"
              idPrefix="profile"
              label="Email (optional)"
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={(event) => update("email", event.target.value)}
              error={errors.email}
              description="Saved on your profile only. You always sign in with your mobile number."
            />
            {user.mobile && (
              <TextField
                name="mobile"
                idPrefix="profile"
                label="Mobile number"
                value={formatMobile(user.mobile)}
                dir="ltr"
                disabled
                description="Your mobile number is how you sign in, so it can’t be changed here."
              />
            )}
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Spinner data-icon="inline-start" />}
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export { EditProfileDialog };
