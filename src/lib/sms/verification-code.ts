import { normalizeIranMobile } from "@/lib/iran";
import { randomInt } from "node:crypto";

import { SmsError } from "./types";

const VERIFICATION_CODE_LENGTH = 6;

/** 6 random digits from a cryptographically secure source, e.g. `"042917"`. */
function randomVerificationCode(): string {
  return String(randomInt(0, 10 ** VERIFICATION_CODE_LENGTH)).padStart(
    VERIFICATION_CODE_LENGTH,
    "0",
  );
}

/** Normalises a mobile number for sending, or throws an `SmsError`. */
function toReceptor(mobile: string): string {
  const normalized = normalizeIranMobile(mobile);
  if (!normalized) throw new SmsError("Not an Iranian mobile number");
  return normalized;
}

export { randomVerificationCode, toReceptor, VERIFICATION_CODE_LENGTH };
