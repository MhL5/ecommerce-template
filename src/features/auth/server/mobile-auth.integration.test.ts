import { VERIFICATION_CODE_RATE_LIMITED } from "@/features/auth/utils/verification-code";
import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { createUser } from "@/test/integration/factories";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The fake SMS provider (the default) writes every message to the console and,
// outside production, makes every Verification Code `SMS_FAKE_CODE`.
const FAKE_CODE = "11111";
const MOBILE = "09121112233";

let sms: string[];

beforeEach(() => {
  sms = [];
  vi.spyOn(console, "info").mockImplementation((line: string) => {
    if (line.startsWith("[sms:fake]")) sms.push(line);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

function sendCode(phoneNumber: string, headers = new Headers()) {
  return auth.api.sendPhoneNumberOTP({ body: { phoneNumber }, headers });
}

/** Signs in with a Verification Code and returns the session cookie headers. */
async function signInWithCode(phoneNumber: string, code = FAKE_CODE) {
  const { headers, response } = await auth.api.verifyPhoneNumber({
    body: { phoneNumber, code },
    returnHeaders: true,
  });
  const cookie = headers.get("set-cookie") ?? "";
  return {
    response,
    headers: new Headers({ cookie: cookie.split(";")[0]! }),
  };
}

async function rejection(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error as { status: string; body?: { code?: string } };
  }
  throw new Error("Expected the call to fail");
}

describe("sign-up and sign-in with a Verification Code", () => {
  it("sends the fixed dev code and signs a new number up as a Customer", async () => {
    // Any form `normalizeIranMobile` accepts; stored as 09XXXXXXXXX.
    await sendCode("+98 912 111 2233");
    expect(sms).toEqual([
      `[sms:fake] to ${MOBILE}: Verification Code ${FAKE_CODE}`,
    ]);

    const { response, headers } = await signInWithCode("۰۹۱۲۱۱۱۲۲۳۳");
    expect(response.user).toMatchObject({
      phoneNumber: MOBILE,
      phoneNumberVerified: true,
      name: MOBILE,
      email: `${MOBILE}@mobile.invalid`,
    });

    const session = await auth.api.getSession({ headers });
    expect(session?.user.id).toBe(response.user?.id);
    expect(session?.user.role).toBe("user");
    expect(await db.user.count()).toBe(1);
    // No password until the Customer sets one.
    expect(await db.account.count()).toBe(0);
  });

  it("signs an existing account in instead of creating another", async () => {
    const user = await createUser({ phoneNumber: MOBILE });
    const { response } = await signInWithCode(MOBILE);
    expect(response.user?.id).toBe(user.id);
    expect(await db.user.count()).toBe(1);
  });

  it("rejects a wrong code", async () => {
    await sendCode(MOBILE);
    const error = await rejection(signInWithCode(MOBILE, "99999"));
    expect(error.body?.code).toBe("INVALID_OTP");
    expect(await db.user.count()).toBe(0);
  });

  it("rejects something that isn't an Iranian mobile number", async () => {
    const error = await rejection(sendCode("+1 555 0100"));
    expect(error.status).toBe("BAD_REQUEST");
    expect(error.body?.code).toBe("INVALID_PHONE_NUMBER");
    expect(sms).toEqual([]);
  });
});

describe("Verification Code rate limit", () => {
  it("blocks a second code for the same number with a wait message", async () => {
    await sendCode(MOBILE);
    const error = (await rejection(sendCode("+989121112233"))) as {
      status: string;
      body: { code: string; message: string; retryAfterSeconds: number };
    };
    expect(error.status).toBe("TOO_MANY_REQUESTS");
    expect(error.body.code).toBe(VERIFICATION_CODE_RATE_LIMITED);
    expect(error.body.message).toBe(
      "Please wait 2 minutes before asking for another Verification Code.",
    );
    expect(error.body.retryAfterSeconds).toBeGreaterThan(100);
    expect(sms).toHaveLength(1);
  });

  it("counts requests per IP across numbers", async () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.7" });
    for (let i = 0; i < 10; i++) await sendCode(`0912000000${i}`, headers);
    const error = await rejection(sendCode("09120000010", headers));
    expect(error.body?.code).toBe(VERIFICATION_CODE_RATE_LIMITED);
    expect(sms).toHaveLength(10);
  });

  it("applies to password reset codes too", async () => {
    await createUser({ phoneNumber: MOBILE });
    await sendCode(MOBILE);
    const error = await rejection(
      auth.api.requestPasswordResetPhoneNumber({
        body: { phoneNumber: MOBILE },
      }),
    );
    expect(error.body?.code).toBe(VERIFICATION_CODE_RATE_LIMITED);
  });
});

describe("password", () => {
  it("can be set after a code sign-in and then used without SMS", async () => {
    const { headers } = await signInWithCode(MOBILE);
    await auth.api.setPassword({
      body: { newPassword: "secret123" },
      headers,
    });

    sms = [];
    const signedIn = await auth.api.signInPhoneNumber({
      body: { phoneNumber: "0912 111 2233", password: "secret123" },
    });
    expect(signedIn.user.phoneNumber).toBe(MOBILE);
    expect(sms).toEqual([]);

    const error = await rejection(
      auth.api.signInPhoneNumber({
        body: { phoneNumber: MOBILE, password: "wrong-password1" },
      }),
    );
    expect(error.body?.code).toBe("INVALID_PHONE_NUMBER_OR_PASSWORD");
  });

  it("is reset with a Verification Code", async () => {
    const { headers } = await signInWithCode(MOBILE);
    await auth.api.setPassword({ body: { newPassword: "secret123" }, headers });

    await auth.api.requestPasswordResetPhoneNumber({
      body: { phoneNumber: MOBILE },
    });
    expect(sms).toEqual([
      `[sms:fake] to ${MOBILE}: Verification Code ${FAKE_CODE}`,
    ]);

    const wrong = await rejection(
      auth.api.resetPasswordPhoneNumber({
        body: { phoneNumber: MOBILE, otp: "99999", newPassword: "newpass123" },
      }),
    );
    expect(wrong.body?.code).toBe("INVALID_OTP");

    await auth.api.resetPasswordPhoneNumber({
      body: { phoneNumber: MOBILE, otp: FAKE_CODE, newPassword: "newpass123" },
    });
    const signedIn = await auth.api.signInPhoneNumber({
      body: { phoneNumber: MOBILE, password: "newpass123" },
    });
    expect(signedIn.user.phoneNumber).toBe(MOBILE);
  });
});

describe("email", () => {
  it("can't be used to sign up or sign in", async () => {
    const user = await createUser({ phoneNumber: MOBILE });
    expect(
      (
        await rejection(
          auth.api.signUpEmail({
            body: {
              name: "Someone",
              email: "someone@example.test",
              password: "secret123",
            },
          }),
        )
      ).status,
    ).toBe("BAD_REQUEST");
    expect(
      (
        await rejection(
          auth.api.signInEmail({
            body: { email: user.email, password: "secret123" },
          }),
        )
      ).status,
    ).toBe("BAD_REQUEST");
  });
});
