import { describe, expect, it } from "vitest";

import { verificationCodeWaitMessage } from "./verification-code";

describe("verificationCodeWaitMessage", () => {
  it("counts seconds under a minute", () => {
    expect(verificationCodeWaitMessage(1)).toBe(
      "Please wait 1 second before asking for another Verification Code.",
    );
    expect(verificationCodeWaitMessage(42.2)).toBe(
      "Please wait 43 seconds before asking for another Verification Code.",
    );
  });

  it("rounds longer waits up to whole minutes", () => {
    expect(verificationCodeWaitMessage(60)).toBe(
      "Please wait 1 minute before asking for another Verification Code.",
    );
    expect(verificationCodeWaitMessage(119)).toBe(
      "Please wait 2 minutes before asking for another Verification Code.",
    );
    expect(verificationCodeWaitMessage(3600)).toBe(
      "Please wait 60 minutes before asking for another Verification Code.",
    );
  });

  it("never asks to wait less than a second", () => {
    expect(verificationCodeWaitMessage(0)).toBe(
      "Please wait 1 second before asking for another Verification Code.",
    );
  });
});
