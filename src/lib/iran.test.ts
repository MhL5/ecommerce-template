import { describe, expect, it } from "vitest";

import {
  IRAN_PROVINCES,
  normalizeIranMobile,
  normalizeIranPostalCode,
  normalizeIranProvince,
  toLatinDigits,
} from "./iran";

describe("toLatinDigits", () => {
  it("converts Persian and Arabic digits", () => {
    expect(toLatinDigits("۰۹۱۲ ٣٤٥")).toBe("0912 345");
  });
});

describe("normalizeIranMobile", () => {
  it.each([
    "09123456789",
    "9123456789",
    "+989123456789",
    "00989123456789",
    "989123456789",
    "0912 345 6789",
    "۰۹۱۲۳۴۵۶۷۸۹",
  ])("normalises %s", (input) => {
    expect(normalizeIranMobile(input)).toBe("09123456789");
  });

  it.each(["", "0812345678", "091234567", "091234567890", "abc"])(
    "rejects %s",
    (input) => {
      expect(normalizeIranMobile(input)).toBeNull();
    },
  );
});

describe("normalizeIranPostalCode", () => {
  it("accepts 10 digits with separators", () => {
    expect(normalizeIranPostalCode("۱۲۳۴۵-۶۷۸۹۰")).toBe("1234567890");
  });

  it("rejects other lengths", () => {
    expect(normalizeIranPostalCode("123456789")).toBeNull();
  });
});

describe("IRAN_PROVINCES", () => {
  it("lists all 31 provinces once", () => {
    expect(new Set(IRAN_PROVINCES).size).toBe(31);
  });
});

describe("normalizeIranProvince", () => {
  it("accepts a listed province with stray spaces", () => {
    expect(normalizeIranProvince("  خراسان   رضوی ")).toBe("خراسان رضوی");
  });

  it("accepts Arabic yeh and kaf", () => {
    expect(normalizeIranProvince("كرمانشاه")).toBe("کرمانشاه");
    expect(normalizeIranProvince("يزد")).toBe("یزد");
  });

  it.each(["", "Tehran", "تهران بزرگ"])("rejects %s", (input) => {
    expect(normalizeIranProvince(input)).toBeNull();
  });
});
