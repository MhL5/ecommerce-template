"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Link } from "@/components/ui/link";
import { useAuthActions } from "@/features/auth/hooks/use-auth-actions";
import type { PublicUser } from "@/features/auth/types";
import { hasDisplayName } from "@/features/auth/utils/identity";
import { contactLine, displayName } from "@/features/auth/utils/user";
import type { Route } from "next";

/** Shown on /login and /register when someone is already signed in. */
function SignedInNotice({
  user,
  continueTo,
}: {
  user: PublicUser;
  continueTo: Route;
}) {
  const { logout } = useAuthActions();
  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>You’re already signed in</CardTitle>
        <CardDescription>
          Signed in as {displayName(user)}
          {hasDisplayName(user) && user.mobile ? ` (${contactLine(user)})` : ""}
          .
        </CardDescription>
      </CardHeader>
      <CardFooter className="gap-3">
        <Button nativeButton={false} render={<Link href={continueTo} />}>
          Continue
        </Button>
        <Button variant="outline" onClick={() => void logout()}>
          Sign out
        </Button>
      </CardFooter>
    </Card>
  );
}

export { SignedInNotice };
