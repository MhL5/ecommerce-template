import { mobileIdentity } from "@/features/auth/server/mobile-identity-plugin";
import { placeholderEmail } from "@/features/auth/utils/identity";
import { getFixedVerificationCode, getSmsProvider } from "@/lib/sms";
import { db } from "@/prisma/db";
import { dash } from "@better-auth/infra";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin, phoneNumber } from "better-auth/plugins";

/**
 * In development the fake SMS provider makes every Verification Code the same
 * (`SMS_FAKE_CODE`, `11111` by default). Better Auth generates its own codes,
 * so the fixed one is what gets "sent", and `verifyOTP` accepts it.
 */
const fixedCode = getFixedVerificationCode();

function sendVerificationCode({
  phoneNumber,
  code,
}: {
  phoneNumber: string;
  code: string;
}) {
  return getSmsProvider().sendVerificationCode(phoneNumber, fixedCode ?? code);
}

/**
 * Accounts are identified by their mobile number (ADR 0002): sign-up and
 * sign-in by Verification Code, or by mobile number and an optional password.
 * Email/password sign-in is off for everyone; email is an optional profile
 * field (see `features/auth/utils/identity.ts` for the placeholder email).
 */
const auth = betterAuth({
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: false,
    // Still applies to phone-number passwords (set, change, reset).
    minPasswordLength: 8,
  },
  plugins: [
    // Must come before `phoneNumber`: it normalises mobile numbers and
    // rate-limits Verification Codes before the plugin's endpoints run.
    mobileIdentity(),
    phoneNumber({
      sendOTP: sendVerificationCode,
      sendPasswordResetOTP: sendVerificationCode,
      verifyOTP: fixedCode ? ({ code }) => code === fixedCode : undefined,
      phoneNumberValidator: (mobile) => /^09\d{9}$/.test(mobile),
      // New mobile numbers become new Customers, named after their number
      // until they give a name.
      signUpOnVerification: {
        getTempEmail: placeholderEmail,
        getTempName: (mobile) => mobile,
      },
    }),
    admin(),
    dash(),
  ],
});

export { auth };
