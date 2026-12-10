import { db } from "@/prisma/db";
import { describe, expect, it, vi } from "vitest";

import {
  VerificationCodeRateLimitError,
  assertCanRequestVerificationCode,
} from "./rate-limit";
import { VERIFICATION_CODE_RULES } from "./rate-limit-rules";

vi.mock("server-only", () => ({}));

const IP_LIMIT = VERIFICATION_CODE_RULES.find(
  (rule) => rule.scope === "ip",
)!.max;

describe("assertCanRequestVerificationCode", () => {
  it("holds the IP limit under parallel requests for different mobiles", async () => {
    const ip = "203.0.113.7";
    const attempts = IP_LIMIT + 5;
    const results = await Promise.allSettled(
      Array.from({ length: attempts }, (_, i) =>
        assertCanRequestVerificationCode({
          mobile: `0912${String(i).padStart(7, "0")}`,
          ip,
        }),
      ),
    );

    const passed = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(passed).toHaveLength(IP_LIMIT);
    for (const result of rejected) {
      expect(result.reason).toBeInstanceOf(VerificationCodeRateLimitError);
      expect((result.reason as VerificationCodeRateLimitError).scope).toBe(
        "ip",
      );
    }
    expect(await db.smsCodeRequest.count({ where: { ip } })).toBe(IP_LIMIT);
  });
});
