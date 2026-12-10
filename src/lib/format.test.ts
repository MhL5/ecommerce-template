import { describe, expect, it } from "vitest";

import {
  formatDate,
  formatDateTime,
  formatDayMonth,
  formatNumber,
  formatPercent,
  formatPrice,
  formatRating,
} from "./format";

// Unicode marks Intl adds around signs in right-to-left locales.
const LRM = "‎";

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

describe("formatDate", () => {
  it("renders the Solar Hijri date with Persian digits", () => {
    // 10 December 2026 is 19 Azar 1405.
    expect(formatDate("2026-12-10T12:00:00Z")).toBe("۱۹ آذر ۱۴۰۵");
  });

  it("uses Tehran's day, not UTC's", () => {
    // 21:00 UTC on 9 December is 00:30 on 10 December in Tehran.
    expect(formatDate("2026-12-09T21:00:00Z")).toBe("۱۹ آذر ۱۴۰۵");
  });

  it("starts the year at Nowruz", () => {
    expect(formatDate(new Date("2026-03-21T12:00:00Z"))).toBe("۱ فروردین ۱۴۰۵");
  });

  it("accepts a timestamp", () => {
    expect(formatDate(Date.UTC(2026, 11, 10, 12))).toBe("۱۹ آذر ۱۴۰۵");
  });
});

describe("formatDateTime", () => {
  it("adds the Tehran time", () => {
    expect(formatDateTime("2026-12-10T12:00:00Z")).toBe("۱۹ آذر ۱۴۰۵، ۱۵:۳۰");
  });
});

describe("formatDayMonth", () => {
  it("drops the year", () => {
    expect(formatDayMonth("2026-12-10T12:00:00Z")).toBe("۱۹ آذر");
  });
});

describe("formatNumber", () => {
  it("renders Persian digits with Persian grouping", () => {
    expect(formatNumber(1_234_567)).toBe("۱٬۲۳۴٬۵۶۷");
  });

  it("uses the Persian decimal separator", () => {
    expect(formatNumber(2.5)).toBe("۲٫۵");
  });
});

describe("formatRating", () => {
  it("always shows one decimal", () => {
    expect(formatRating(4)).toBe("۴٫۰");
    expect(formatRating(4.25)).toBe("۴٫۳");
  });
});

describe("formatPercent", () => {
  it("renders a whole percentage with the Persian percent sign", () => {
    expect(formatPercent(12)).toBe("۱۲٪");
  });

  it("signs a change when asked", () => {
    expect(formatPercent(12, { signed: true })).toBe(`${LRM}+۱۲٪`);
    expect(formatPercent(-5, { signed: true })).toBe(`${LRM}−۵٪`);
    expect(formatPercent(0, { signed: true })).toBe("۰٪");
  });
});
