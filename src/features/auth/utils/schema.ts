import { normalizeIranMobile, toLatinDigits } from "@/lib/iran";
import { z } from "zod";

/** Any form `normalizeIranMobile` accepts, normalised to `09XXXXXXXXX`. */
const mobile = z
  .string()
  .trim()
  .min(1, { error: "Mobile number is required" })
  .transform((value, ctx) => {
    const normalized = normalizeIranMobile(value);
    if (normalized) return normalized;
    ctx.issues.push({
      code: "custom",
      message: "Enter a mobile number like 0912 345 6789",
      input: value,
    });
    return z.NEVER;
  });

/** The digits of a Verification Code (Persian digits are accepted). */
const verificationCode = z
  .string()
  .transform((value) => toLatinDigits(value).replace(/\s/g, ""))
  .pipe(
    z
      .string()
      .min(1, { error: "Enter the code we sent you" })
      .regex(/^\d{4,8}$/, { error: "Enter the code we sent you" }),
  );

const newPassword = z
  .string()
  .min(8, { error: "Use at least 8 characters" })
  .regex(/[A-Za-z]/, { error: "Include at least one letter" })
  .regex(/\d/, { error: "Include at least one number" });

const mobileSchema = z.object({ mobile });

const verificationCodeSchema = z.object({ code: verificationCode });

const passwordSignInSchema = z.object({
  mobile,
  password: z.string().min(1, { error: "Password is required" }),
});

const setPasswordSchema = z
  .object({
    password: newPassword,
    confirmPassword: z.string().min(1, { error: "Confirm your password" }),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    error: "Passwords don’t match",
  });

const resetPasswordSchema = z
  .object({
    code: verificationCode,
    password: newPassword,
    confirmPassword: z.string().min(1, { error: "Confirm your new password" }),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    error: "Passwords don’t match",
  });

const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, { error: "Enter your current password" }),
    password: newPassword,
    confirmPassword: z.string().min(1, { error: "Confirm your new password" }),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    error: "Passwords don’t match",
  })
  .refine((values) => values.password !== values.currentPassword, {
    path: ["password"],
    error: "Choose a password you haven’t used here",
  });

/** Name and optional email; an empty email means "no email". */
const profileSchema = z.object({
  name: z.string().trim().min(2, { error: "Enter your full name" }).max(100),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(
      z.union([
        z.literal(""),
        z.email({ error: "Enter a valid email address" }),
      ]),
    ),
});

type FieldErrors<T> = Partial<Record<keyof T, string>>;

/** First message per field from a zod parse, or `null` when valid. */
function fieldErrors<S extends z.ZodType>(
  schema: S,
  values: Record<string, unknown>,
): FieldErrors<z.input<S>> | null {
  const result = schema.safeParse(values);
  if (result.success) return null;
  const errors: FieldErrors<z.input<S>> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof z.input<S> | undefined;
    if (key !== undefined && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export {
  changePasswordSchema,
  fieldErrors,
  mobileSchema,
  passwordSignInSchema,
  profileSchema,
  resetPasswordSchema,
  setPasswordSchema,
  verificationCodeSchema,
  type FieldErrors,
};
