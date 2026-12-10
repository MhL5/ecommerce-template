import { describe, expect, it } from "vitest";

import { initials } from "./initials";

describe("initials", () => {
  it("takes up to two initials", () => {
    expect(initials("alex morgan lee")).toBe("AM");
  });

  it("gives nothing for a mobile number", () => {
    expect(initials("09121234567")).toBe("");
  });
});
