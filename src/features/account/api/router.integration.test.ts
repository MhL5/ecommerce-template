import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { createUser } from "@/test/integration/factories";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { accountRouter } from "./router";

const MOBILE = "09121112233";

let headers: Headers;

beforeEach(async () => {
  vi.spyOn(console, "info").mockImplementation(() => {});
  // Signs up with the fake provider's fixed Verification Code.
  const result = await auth.api.verifyPhoneNumber({
    body: { phoneNumber: MOBILE, code: "11111" },
    returnHeaders: true,
  });
  headers = new Headers({
    cookie: result.headers.get("set-cookie")!.split(";")[0]!,
  });
});

const context = () => ({ headers, source: "internal" as const });

describe("account.setPassword", () => {
  it("sets a first password, then refuses to overwrite it", async () => {
    expect(
      await call(accountRouter.security, undefined, { context: context() }),
    ).toEqual({ hasPassword: false });

    await call(
      accountRouter.setPassword,
      { newPassword: "secret123" },
      { context: context() },
    );
    expect(
      await call(accountRouter.security, undefined, { context: context() }),
    ).toEqual({ hasPassword: true });

    await expect(
      call(
        accountRouter.setPassword,
        { newPassword: "other1234" },
        { context: context() },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const signedIn = await auth.api.signInPhoneNumber({
      body: { phoneNumber: MOBILE, password: "secret123" },
    });
    expect(signedIn.user.phoneNumber).toBe(MOBILE);
  });
});

describe("account.updateProfile", () => {
  it("saves the name and an optional email, and clears it back to the placeholder", async () => {
    await call(
      accountRouter.updateProfile,
      { name: "Sara Ahmadi", email: "Sara@Example.test" },
      { context: context() },
    );
    let row = await db.user.findUniqueOrThrow({
      where: { phoneNumber: MOBILE },
    });
    expect(row).toMatchObject({
      name: "Sara Ahmadi",
      email: "sara@example.test",
      emailVerified: false,
    });

    await call(
      accountRouter.updateProfile,
      { name: "Sara Ahmadi", email: "" },
      { context: context() },
    );
    row = await db.user.findUniqueOrThrow({ where: { phoneNumber: MOBILE } });
    expect(row.email).toBe(`${MOBILE}@mobile.invalid`);
  });

  it("refuses an email another account uses", async () => {
    await createUser({ email: "taken@example.test" });
    await expect(
      call(
        accountRouter.updateProfile,
        { name: "Sara", email: "taken@example.test" },
        { context: context() },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
