import { describe, expect, it } from "vitest";

import {
  VerificationCodeRateLimitError,
  checkVerificationCodeRequest,
} from "./rate-limit-rules";

const now = new Date("2026-12-10T12:00:00Z");
const minutesAgo = (minutes: number) =>
  new Date(now.getTime() - minutes * 60_000);

describe("checkVerificationCodeRequest", () => {
  it("allows the first request", () => {
    expect(
      checkVerificationCodeRequest({ now, mobileRequests: [], ipRequests: [] }),
    ).toEqual({ allowed: true });
  });

  it("allows 1 per mobile number per 2 minutes", () => {
    expect(
      checkVerificationCodeRequest({
        now,
        mobileRequests: [minutesAgo(1.5)],
        ipRequests: [],
      }),
    ).toEqual({ allowed: false, scope: "mobile", retryAt: minutesAgo(-0.5) });

    expect(
      checkVerificationCodeRequest({
        now,
        mobileRequests: [minutesAgo(2)],
        ipRequests: [],
      }),
    ).toEqual({ allowed: true });
  });

  it("allows 5 per mobile number per hour", () => {
    const fourInHour = [10, 20, 30, 40].map(minutesAgo);
    expect(
      checkVerificationCodeRequest({
        now,
        mobileRequests: fourInHour,
        ipRequests: [],
      }),
    ).toEqual({ allowed: true });

    // The oldest of the last five (50 minutes ago) leaves the window in 10.
    expect(
      checkVerificationCodeRequest({
        now,
        mobileRequests: [...fourInHour, minutesAgo(50), minutesAgo(70)],
        ipRequests: [],
      }),
    ).toEqual({ allowed: false, scope: "mobile", retryAt: minutesAgo(-10) });
  });

  it("allows 10 per IP per hour", () => {
    const ipRequests = Array.from({ length: 10 }, (_, i) => minutesAgo(5 + i));
    expect(
      checkVerificationCodeRequest({ now, mobileRequests: [], ipRequests }),
    ).toEqual({ allowed: false, scope: "ip", retryAt: minutesAgo(-46) });

    expect(
      checkVerificationCodeRequest({
        now,
        mobileRequests: [],
        ipRequests: ipRequests.slice(1),
      }),
    ).toEqual({ allowed: true });
  });

  it("skips the IP limit when the IP is unknown", () => {
    expect(
      checkVerificationCodeRequest({
        now,
        mobileRequests: [],
        ipRequests: null,
      }),
    ).toEqual({ allowed: true });
  });

  it("reports the limit that frees up last", () => {
    expect(
      checkVerificationCodeRequest({
        now,
        mobileRequests: [1, 10, 20, 30, 40].map(minutesAgo),
        ipRequests: [],
      }),
    ).toEqual({ allowed: false, scope: "mobile", retryAt: minutesAgo(-20) });
  });

  it("ignores requests outside every window", () => {
    expect(
      checkVerificationCodeRequest({
        now,
        mobileRequests: [61, 70, 80, 90, 100, 110].map(minutesAgo),
        ipRequests: Array.from({ length: 20 }, () => minutesAgo(90)),
      }),
    ).toEqual({ allowed: true });
  });
});

describe("VerificationCodeRateLimitError", () => {
  it("rounds the wait up to whole seconds", () => {
    const error = new VerificationCodeRateLimitError(
      "mobile",
      new Date(now.getTime() + 90_500),
      now,
    );
    expect(error.retryAfterSeconds).toBe(91);
    expect(error.scope).toBe("mobile");
    expect(error).toBeInstanceOf(Error);
  });
});
