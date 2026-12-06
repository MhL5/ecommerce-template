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
import { useState } from "react";

function EditProfileDialog({ user }: { user: PublicUser }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user.name);
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const { updateProfile } = useAuthActions();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        // Start from the saved name each time the dialog opens.
        if (next) {
          setName(user.name);
          setError(undefined);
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
            if (name.trim().length < 2) {
              setError("Enter your full name");
              return;
            }
            setPending(true);
            const result = await updateProfile({ name });
            setPending(false);
            if (!result.ok) {
              setError(result.error);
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
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError(undefined);
              }}
              error={error}
            />
            <TextField
              name="email"
              idPrefix="profile"
              label="Email"
              value={user.email}
              disabled
              description="Email is your sign-in and links your orders, so it can’t be changed here."
            />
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
