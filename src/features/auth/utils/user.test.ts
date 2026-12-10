import { describe, expect, it } from "vitest";

import { contactLine, displayName, toPublicUser } from "./user";

const row = {
  id: "u1",
  name: "09121234567",
  email: "09121234567@mobile.invalid",
  phoneNumber: "09121234567",
  role: "user",
  createdAt: new Date("2026-01-02T03:04:05.000Z"),
};

describe("toPublicUser", () => {
  it("hides the placeholder email and exposes the mobile number", () => {
    expect(toPublicUser(row)).toEqual({
      id: "u1",
      name: "09121234567",
      mobile: "09121234567",
      email: null,
      role: "customer",
      createdAt: "2026-01-02T03:04:05.000Z",
    });
  });

  it("keeps a real profile email and the admin role", () => {
    const user = toPublicUser({
      ...row,
      email: "sam@example.test",
      role: "admin",
    });
    expect(user.email).toBe("sam@example.test");
    expect(user.role).toBe("admin");
  });
});

describe("displayName", () => {
  it("shows the formatted mobile number until a name is given", () => {
    expect(displayName({ name: "09121234567", mobile: "09121234567" })).toBe(
      "0912 123 4567",
    );
    expect(displayName({ name: "Sara Ahmadi", mobile: "09121234567" })).toBe(
      "Sara Ahmadi",
    );
  });
});

describe("contactLine", () => {
  it("prefers the mobile number, then the email", () => {
    expect(contactLine({ mobile: "09121234567", email: "a@b.test" })).toBe(
      "0912 123 4567",
    );
    expect(contactLine({ mobile: null, email: "a@b.test" })).toBe("a@b.test");
    expect(contactLine({ mobile: null, email: null })).toBe("");
  });
});
