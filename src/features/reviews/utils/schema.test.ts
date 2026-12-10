import { describe, expect, it } from "vitest";

import { reviewAuthorName } from "./schema";

describe("reviewAuthorName", () => {
  it("shortens the surname to an initial", () => {
    expect(reviewAuthorName("Priya Shah")).toBe("Priya S.");
    expect(reviewAuthorName("Cher")).toBe("Cher");
  });

  it("never publishes a mobile number", () => {
    expect(reviewAuthorName("09121234567")).toBe("Customer");
  });
});
