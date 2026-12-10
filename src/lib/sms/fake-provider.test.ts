import { describe, expect, it, vi } from "vitest";

import { assertFakeSmsAllowed, createFakeSmsProvider } from "./fake-provider";
import { SmsError } from "./types";

describe("createFakeSmsProvider", () => {
  it("uses the fixed code when one is set", () => {
    const provider = createFakeSmsProvider({ fixedCode: "11111" });
    expect(provider.fixedVerificationCode).toBe("11111");
    expect(provider.generateVerificationCode()).toBe("11111");
  });

  it("generates random 6-digit codes without a fixed code", () => {
    const provider = createFakeSmsProvider();
    expect(provider.fixedVerificationCode).toBeNull();
    const codes = Array.from({ length: 20 }, () =>
      provider.generateVerificationCode(),
    );
    for (const code of codes) expect(code).toMatch(/^\d{6}$/);
    expect(new Set(codes).size).toBeGreaterThan(1);
  });

  it("logs Verification Codes to the normalised mobile number", async () => {
    const log = vi.fn();
    const provider = createFakeSmsProvider({ log });
    await provider.sendVerificationCode("+98 912 345 6789", "11111");
    expect(log).toHaveBeenCalledWith(
      "[sms:fake] to 09123456789: Verification Code 11111",
    );
  });

  it("logs notices with their tokens", async () => {
    const log = vi.fn();
    const provider = createFakeSmsProvider({ log });
    await provider.sendNotice("09123456789", "orderShipped", {
      orderNumber: "NS-1234",
      trackingCode: "TR99",
    });
    expect(log).toHaveBeenCalledWith(
      '[sms:fake] to 09123456789: orderShipped {"orderNumber":"NS-1234","trackingCode":"TR99"}',
    );
  });

  it("masks the mobile number and never logs the code with maskLogs", async () => {
    const log = vi.fn();
    const provider = createFakeSmsProvider({ log, maskLogs: true });
    await provider.sendVerificationCode("09123456789", "482913");
    expect(log).toHaveBeenCalledWith(
      "[sms:fake] to 0912***6789: Verification Code ******",
    );
    expect(log.mock.calls[0]![0]).not.toContain("482913");
  });

  it("rejects numbers that are not Iranian mobiles", async () => {
    const provider = createFakeSmsProvider({ log: vi.fn() });
    await expect(
      provider.sendVerificationCode("02112345678", "11111"),
    ).rejects.toBeInstanceOf(SmsError);
  });
});

describe("assertFakeSmsAllowed", () => {
  it("allows the fake provider outside production", () => {
    expect(() =>
      assertFakeSmsAllowed({ production: false, allowInProduction: false }),
    ).not.toThrow();
  });

  it("refuses it in production without the opt-in", () => {
    expect(() =>
      assertFakeSmsAllowed({ production: true, allowInProduction: false }),
    ).toThrow("SMS_ALLOW_FAKE_IN_PRODUCTION");
  });

  it("allows it in production with the opt-in", () => {
    expect(() =>
      assertFakeSmsAllowed({ production: true, allowInProduction: true }),
    ).not.toThrow();
  });
});
