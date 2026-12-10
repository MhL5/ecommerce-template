import { describe, expect, it } from "vitest";

import { getClientIp } from "./client-ip";

describe("getClientIp", () => {
  it("uses the last x-forwarded-for entry (the one the proxy added)", () => {
    expect(
      getClientIp(new Headers({ "x-forwarded-for": "1.1.1.1, 203.0.113.7 " })),
    ).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip, then null", () => {
    expect(getClientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe(
      "198.51.100.2",
    );
    expect(getClientIp(new Headers())).toBeNull();
    expect(getClientIp(null)).toBeNull();
  });
});
