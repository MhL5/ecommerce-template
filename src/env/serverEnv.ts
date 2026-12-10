import { createEnv } from "@t3-oss/env-nextjs";
import z from "zod";

/**
 * NOTE:using @ import for `urlSchema` breaks env validation
 * causes this error:Cannot find module './src/schema/urlSchema'
 */
import { urlSchema } from "../schema/urlSchema";

const serverEnv = createEnv({
  server: {
    // Database
    NEXT_DATABASE_URL: urlSchema,
    // AWS S3 object storage
    NEXT_AWS_ENDPOINT_URL_S3: urlSchema,
    NEXT_AWS_ACCESS_KEY_ID: z.string().min(1),
    NEXT_AWS_SECRET_ACCESS_KEY: z.string().min(1),
    NEXT_AWS_REGION: z.string().min(1),
    /** Bucket that holds uploaded Product images. */
    // Optional: image upload in the admin is off until it and
    // NEXT_PUBLIC_IMAGES_BASE_URL are set.
    NEXT_AWS_BUCKET: z.string().min(1).optional(),
    // BetterAuth
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_API_KEY: z.string().min(1),
    BETTER_AUTH_URL: urlSchema,
    // SMS (src/lib/sms). The KAVENEGAR_* vars are required only when
    // SMS_PROVIDER=kavenegar; `getSmsProvider()` checks them on first use.
    SMS_PROVIDER: z.enum(["fake", "kavenegar"]).default("fake"),
    // The fake provider is refused in production unless this is "true".
    SMS_ALLOW_FAKE_IN_PRODUCTION: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    SMS_FAKE_CODE: z
      .string()
      .regex(/^\d{4,8}$/)
      .default("11111"),
    KAVENEGAR_API_KEY: z.string().min(1).optional(),
    KAVENEGAR_TEMPLATE_VERIFICATION_CODE: z.string().min(1).optional(),
    KAVENEGAR_TEMPLATE_ORDER_CONFIRMED: z.string().min(1).optional(),
    KAVENEGAR_TEMPLATE_ORDER_SHIPPED: z.string().min(1).optional(),
    // Payments (see src/lib/payments). `fake` is an in-app test gateway.
    PAYMENT_PROVIDER: z.enum(["fake", "zarinpal"]).default("fake"),
    // Required when PAYMENT_PROVIDER=zarinpal.
    ZARINPAL_MERCHANT_ID: z.string().min(1).optional(),
    // `true` sends Zarinpal requests to sandbox.zarinpal.com.
    ZARINPAL_SANDBOX: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    // The fake gateway lets anyone mark their own Orders paid, so production
    // refuses it unless this is `true` (e.g. a public demo deployment).
    PAYMENT_ALLOW_FAKE_IN_PRODUCTION: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
  },
  experimental__runtimeEnv: process.env,
});

export { serverEnv };
