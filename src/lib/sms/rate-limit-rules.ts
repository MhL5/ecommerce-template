const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

type RateLimitRule = {
  /** What is counted: requests for one mobile number, or from one IP. */
  scope: "mobile" | "ip";
  max: number;
  windowMs: number;
};

/** Limits on Verification Code requests. */
const VERIFICATION_CODE_RULES: readonly RateLimitRule[] = [
  { scope: "mobile", max: 1, windowMs: 2 * MINUTE },
  { scope: "mobile", max: 5, windowMs: HOUR },
  { scope: "ip", max: 10, windowMs: HOUR },
];

/** How far back request history matters: the longest rule window. */
const VERIFICATION_CODE_HISTORY_MS = Math.max(
  ...VERIFICATION_CODE_RULES.map((rule) => rule.windowMs),
);

/** Too many Verification Codes were requested; try again at `retryAt`. */
class VerificationCodeRateLimitError extends Error {
  override readonly name = "VerificationCodeRateLimitError";
  /** Whole seconds until `retryAt`, at least 1. */
  /** Which limit was hit. */
  readonly scope: RateLimitRule["scope"];
  readonly retryAt: Date;
  readonly retryAfterSeconds: number;

  constructor(
    scope: RateLimitRule["scope"],
    retryAt: Date,
    now: Date = new Date(),
  ) {
    super(
      `Too many Verification Code requests; retry at ${retryAt.toISOString()}`,
    );
    this.scope = scope;
    this.retryAt = retryAt;
    this.retryAfterSeconds = Math.max(
      1,
      Math.ceil((retryAt.getTime() - now.getTime()) / 1000),
    );
  }
}

type RateLimitDecision =
  | { allowed: true }
  | { allowed: false; scope: RateLimitRule["scope"]; retryAt: Date };

/**
 * Decides whether one more Verification Code may be requested, given when
 * earlier ones were requested for the same mobile number and from the same IP.
 * When several rules are hit, the one that frees up last wins.
 */
function checkVerificationCodeRequest({
  now,
  mobileRequests,
  ipRequests,
  rules = VERIFICATION_CODE_RULES,
}: {
  now: Date;
  mobileRequests: readonly Date[];
  /** `null` when the IP is unknown: IP rules are skipped. */
  ipRequests: readonly Date[] | null;
  rules?: readonly RateLimitRule[];
}): RateLimitDecision {
  let blocked: { scope: RateLimitRule["scope"]; retryAt: Date } | null = null;

  for (const rule of rules) {
    const history = rule.scope === "mobile" ? mobileRequests : ipRequests;
    if (!history) continue;

    const since = now.getTime() - rule.windowMs;
    const inWindow = history
      .map((date) => date.getTime())
      .filter((time) => time > since && time <= now.getTime())
      .sort((a, b) => b - a);
    if (inWindow.length < rule.max) continue;

    // A slot frees up when the `max`-th newest request leaves the window.
    const retryAt = new Date(inWindow[rule.max - 1]! + rule.windowMs);
    if (!blocked || retryAt > blocked.retryAt) {
      blocked = { scope: rule.scope, retryAt };
    }
  }

  return blocked ? { allowed: false, ...blocked } : { allowed: true };
}

export {
  checkVerificationCodeRequest,
  VERIFICATION_CODE_HISTORY_MS,
  VERIFICATION_CODE_RULES,
  VerificationCodeRateLimitError,
};
export type { RateLimitDecision, RateLimitRule };
