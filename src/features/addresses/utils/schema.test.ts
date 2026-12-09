import { describe, expect, it } from "vitest";

import { validateAddress } from "./schema";

const valid = {
  label: "",
  recipientName: "سارا احمدی",
  recipientMobile: "۰۹۱۲ ۳۴۵ ۶۷۸۹",
  province: "تهران",
  city: "تهران",
  streetAddress: "خیابان ولیعصر، کوچه نیلوفر، پلاک ۱۲",
  postalCode: "۱۵۱۱۷-۳۴۵۸۱",
};

describe("validateAddress", () => {
  it("normalises the mobile number and postal code", () => {
    const result = validateAddress(valid);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.recipientMobile).toBe("09123456789");
    expect(result.data.postalCode).toBe("1511734581");
  });

  it("rejects a province that isn't on the list", () => {
    const result = validateAddress({ ...valid, province: "Tehran" });
    expect(result).toEqual({
      success: false,
      errors: { province: "Choose a province" },
    });
  });

  it("explains a missing province, bad mobile and short postal code", () => {
    const result = validateAddress({
      ...valid,
      province: undefined,
      recipientMobile: "0812345678",
      postalCode: "12345",
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors.province).toBe("Province is required");
    expect(result.errors.recipientMobile).toMatch(/mobile number/);
    expect(result.errors.postalCode).toMatch(/10-digit/);
  });
});
