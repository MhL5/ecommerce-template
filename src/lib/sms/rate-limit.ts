import { normalizeIranMobile } from "@/lib/iran";
import { db } from "@/prisma/db";
import "server-only";

import {
  VERIFICATION_CODE_HISTORY_MS,
  VerificationCodeRateLimitError,
  checkVerificationCodeRequest,
} from "./rate-limit-rules";

/** Request rows older than this are deleted. */
const RETENTION_MS = 24 * 60 * 60 * 1000;

/**
 * Checks the Verification Code rate limits (see `VERIFICATION_CODE_RULES`:
 * 1 per mobile number per 2 minutes, 5 per mobile per hour, 10 per IP per
 * hour) and, if allowed, records the request. Call it right before sending a
 * code.
 *
 * Requests for the same mobile number, and from the same IP, are serialised
 * with Postgres advisory locks, so concurrent calls on different server
 * instances can't both slip through.
 *
 * @param ip The client IP, or `null` when unknown (the IP limit is skipped).
 * @throws {VerificationCodeRateLimitError} with `retryAt` / `retryAfterSeconds`.
 * @throws {Error} if `mobile` is not an Iranian mobile number.
 */
async function assertCanRequestVerificationCode({
  mobile,
  ip,
}: {
  mobile: string;
  ip: string | null;
}): Promise<void> {
  const normalized = normalizeIranMobile(mobile);
  if (!normalized) throw new Error("Not an Iranian mobile number");

  const now = new Date();
  const since = new Date(now.getTime() - VERIFICATION_CODE_HISTORY_MS);

  const decision = await db.$transaction(async (tx) => {
    // Held until the transaction ends. Always mobile first, then IP, so two
    // requests can't each hold the lock the other waits for. The IP lock uses
    // the two-key form, a separate key space, so it never collides with a
    // mobile lock.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`sms_code_request:${normalized}`}))`;
    if (ip)
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('sms_code_request_ip'), hashtext(${ip}))`;

    const mobileRows = await tx.smsCodeRequest.findMany({
      where: { mobile: normalized, createdAt: { gt: since } },
      select: { createdAt: true },
    });
    const ipRows = ip
      ? await tx.smsCodeRequest.findMany({
          where: { ip, createdAt: { gt: since } },
          select: { createdAt: true },
        })
      : null;

    const result = checkVerificationCodeRequest({
      now,
      mobileRequests: mobileRows.map((row) => row.createdAt),
      ipRequests: ipRows?.map((row) => row.createdAt) ?? null,
    });
    if (result.allowed) {
      await tx.smsCodeRequest.create({
        data: { mobile: normalized, ip, createdAt: now },
      });
    }
    return result;
  });

  await db.smsCodeRequest
    .deleteMany({
      where: { createdAt: { lt: new Date(now.getTime() - RETENTION_MS) } },
    })
    .catch((error: unknown) =>
      console.error("[sms] Could not delete old code requests", error),
    );

  if (!decision.allowed) {
    throw new VerificationCodeRateLimitError(
      decision.scope,
      decision.retryAt,
      now,
    );
  }
}

export { assertCanRequestVerificationCode, VerificationCodeRateLimitError };
