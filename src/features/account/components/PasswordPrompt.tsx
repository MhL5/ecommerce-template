"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PasswordDialog } from "@/features/account/components/PasswordDialog";
import { usePasswordStatus } from "@/features/account/hooks/use-password-status";
import { useSession } from "@/features/auth/hooks/use-session";
import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
/** Dismissed in this tab, for when storage is blocked. */
const dismissedThisVisit = new Set<string>();

function storageKey(userId: string) {
  return `password-prompt-dismissed:${userId}`;
}

function isDismissed(userId: string) {
  try {
    return window.localStorage.getItem(storageKey(userId)) === "1";
  } catch {
    return false;
  }
}

function dismiss(userId: string) {
  try {
    window.localStorage.setItem(storageKey(userId), "1");
  } catch {
    // Storage blocked: the prompt hides for this page view only.
  }
  dismissedThisVisit.add(userId);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * A small, non-blocking card offering to set the optional password, shown to
 * a signed-in user who has none until they set one or press "Not now"
 * (remembered per account in this browser). Accounts start without a
 * password, so it appears right after the first sign-in.
 */
function PasswordPrompt() {
  const { user } = useSession();
  const { hasPassword } = usePasswordStatus(!!user);
  const dismissed = useSyncExternalStore(
    subscribe,
    () => !user || dismissedThisVisit.has(user.id) || isDismissed(user.id),
    () => true,
  );

  if (!user || hasPassword !== false || dismissed) return null;

  return (
    <Card
      role="region"
      aria-label="Set a password"
      className="fixed inset-x-4 bottom-4 z-40 shadow-lg sm:inset-x-auto sm:end-4 sm:w-96"
    >
      <CardHeader>
        <CardTitle>Add a password?</CardTitle>
        <CardDescription>
          Optional. With a password you can sign in even when a Verification
          Code is slow to arrive.
        </CardDescription>
      </CardHeader>
      <CardFooter className="gap-2">
        <PasswordDialog trigger={<Button size="sm">Set password</Button>} />
        <Button size="sm" variant="ghost" onClick={() => dismiss(user.id)}>
          Not now
        </Button>
      </CardFooter>
    </Card>
  );
}

export { PasswordPrompt };
