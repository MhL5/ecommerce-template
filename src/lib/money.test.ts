import { describe, expect, it } from "vitest";

import { MAX_MONEY_TOMAN, exceedsMoneyLimit } from "./money";

describe("exceedsMoneyLimit", () => {
  it("allows amounts up to the limit", () => {
    expect(exceedsMoneyLimit([0, 1_250_000, MAX_MONEY_TOMAN])).toBe(false);
  });

  it("flags any amount above the limit", () => {
    expect(exceedsMoneyLimit([1_000, MAX_MONEY_TOMAN + 1])).toBe(true);
  });

  it("stays below the Postgres int4 maximum", () => {
    expect(MAX_MONEY_TOMAN).toBeLessThan(2_147_483_647);
  });
});
