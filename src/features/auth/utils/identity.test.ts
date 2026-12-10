import { describe, expect, it } from "vitest";

import {
  formatMobile,
  hasDisplayName,
  isPlaceholderEmail,
  placeholderEmail,
  profileEmail,
} from "./identity";

describe("placeholder email", () => {
  it("is the mobile number at a non-routable domain", () => {
    expect(placeholderEmail("09121234567")).toBe("09121234567@mobile.invalid");
    expect(isPlaceholderEmail("09121234567@MOBILE.invalid")).toBe(true);
    expect(isPlaceholderEmail("someone@example.com")).toBe(false);
  });

  it("is never shown as a profile email", () => {
    expect(profileEmail(placeholderEmail("09121234567"))).toBeNull();
    expect(profileEmail("someone@example.com")).toBe("someone@example.com");
    expect(profileEmail(null)).toBeNull();
    expect(profileEmail("")).toBeNull();
  });
});

describe("hasDisplayName", () => {
  it("is false while the name is still the mobile number", () => {
    expect(hasDisplayName({ name: "09121234567", mobile: "09121234567" })).toBe(
      false,
    );
    expect(hasDisplayName({ name: " ", mobile: null })).toBe(false);
    expect(hasDisplayName({ name: "Sara Ahmadi", mobile: "09121234567" })).toBe(
      true,
    );
  });
});

describe("formatMobile", () => {
  it("groups an Iranian mobile number", () => {
    expect(formatMobile("09121234567")).toBe("0912 123 4567");
    expect(formatMobile("+1 555")).toBe("+1 555");
  });
});
