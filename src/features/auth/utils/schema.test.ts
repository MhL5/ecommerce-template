import { describe, expect, it } from "vitest";

import {
  fieldErrors,
  mobileSchema,
  profileSchema,
  verificationCodeSchema,
} from "./schema";

describe("mobileSchema", () => {
  it("normalises any accepted form to 09XXXXXXXXX", () => {
    expect(mobileSchema.parse({ mobile: "+98 912 123 4567" }).mobile).toBe(
      "09121234567",
    );
    expect(mobileSchema.parse({ mobile: "۰۹۱۲۱۲۳۴۵۶۷" }).mobile).toBe(
      "09121234567",
    );
  });

  it("explains what's wrong", () => {
    expect(fieldErrors(mobileSchema, { mobile: "" })).toEqual({
      mobile: "Mobile number is required",
    });
    expect(fieldErrors(mobileSchema, { mobile: "021 1234 5678" })).toEqual({
      mobile: "Enter a mobile number like 0912 345 6789",
    });
  });
});

describe("verificationCodeSchema", () => {
  it("accepts Persian digits and spaces", () => {
    expect(verificationCodeSchema.parse({ code: "۱۱ ۱۱۱" }).code).toBe("11111");
  });

  it("rejects anything but 4–8 digits", () => {
    for (const code of ["", "12", "12a45", "123456789"]) {
      expect(fieldErrors(verificationCodeSchema, { code })).toEqual({
        code: "Enter the code we sent you",
      });
    }
  });
});

describe("profileSchema", () => {
  it("treats an empty email as no email", () => {
    expect(profileSchema.parse({ name: " Sara ", email: " " })).toEqual({
      name: "Sara",
      email: "",
    });
  });

  it("lower-cases a given email and checks it", () => {
    expect(
      profileSchema.parse({ name: "Sara", email: "Sara@Example.TEST" }).email,
    ).toBe("sara@example.test");
    expect(fieldErrors(profileSchema, { name: "Sara", email: "nope" })).toEqual(
      { email: "Enter a valid email address" },
    );
  });
});
