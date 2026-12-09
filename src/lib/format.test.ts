import { describe, expect, it } from "vitest";

import { formatPrice } from "./format";

describe("formatPrice", () => {
  it("renders integer Toman with Persian digits and grouping", () => {
    expect(formatPrice(1_250_000)).toBe("۱٬۲۵۰٬۰۰۰ تومان");
  });

  it("does not divide by 100", () => {
    expect(formatPrice(450)).toBe("۴۵۰ تومان");
  });

  it("renders zero", () => {
    expect(formatPrice(0)).toBe("۰ تومان");
  });
});
