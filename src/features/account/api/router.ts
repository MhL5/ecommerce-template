import { placeholderEmail } from "@/features/auth/utils/identity";
import { profileSchema } from "@/features/auth/utils/schema";
import { auth } from "@/lib/auth";
import { authedProcedure } from "@/lib/orpc/base";
import { db } from "@/prisma/db";
import { Prisma } from "@/prisma/generated/client";
import { openapi } from "@orpc/openapi";
import { APIError } from "better-auth/api";
import { z } from "zod";

/** Whether the user can sign in with a password (a Better Auth credential account). */
async function hasPassword(userId: string) {
  const account = await db.account.findFirst({
    where: { userId, providerId: "credential", password: { not: null } },
    select: { id: true },
  });
  return !!account;
}

/** The signed-in user's own account settings. */
const accountRouter = {
  /** How the user can sign in, besides a Verification Code. */
  security: authedProcedure
    .meta(openapi({ method: "GET", path: "/account/security" }))
    .handler(async ({ context }) => ({
      hasPassword: await hasPassword(context.user.id),
    })),

  /**
   * Sets a first password on an account that has none (changing one goes
   * through Better Auth's `changePassword`, which needs the current one).
   */
  setPassword: authedProcedure
    .meta(openapi({ method: "POST", path: "/account/password" }))
    .input(z.object({ newPassword: z.string().min(8).max(128) }))
    .handler(async ({ input, context, errors }) => {
      if (await hasPassword(context.user.id))
        throw errors.CONFLICT({
          message: "You already have a password. Change it instead.",
        });
      try {
        await auth.api.setPassword({
          body: { newPassword: input.newPassword },
          headers: context.headers,
        });
      } catch (error) {
        if (error instanceof APIError)
          throw errors.BAD_REQUEST({ message: error.message });
        throw error;
      }
      return { hasPassword: true };
    }),

  /**
   * Name and optional email. Email is a profile field only: it isn't used to
   * sign in and is never verified or emailed. Clearing it stores the
   * placeholder (see `features/auth/utils/identity.ts`).
   */
  updateProfile: authedProcedure
    .meta(openapi({ method: "PATCH", path: "/account/profile" }))
    .input(profileSchema)
    .handler(async ({ input, context, errors }) => {
      const { id, phoneNumber, email: currentEmail } = context.user;
      const email =
        input.email || (phoneNumber ? placeholderEmail(phoneNumber) : null);
      try {
        await db.user.update({
          where: { id },
          data: {
            name: input.name,
            ...(email && email !== currentEmail
              ? { email, emailVerified: false }
              : {}),
          },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        )
          throw errors.CONFLICT({
            message: "Another account already uses this email.",
          });
        throw error;
      }
      return { ok: true };
    }),
};

export { accountRouter };
