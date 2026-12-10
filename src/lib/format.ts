/**
 * Display formatting for the one locale the store has: Persian (`fa-IR`),
 * Persian digits and the Solar Hijri calendar (ADR 0002). Dates are shown in
 * Tehran time so the server and the browser always render the same day.
 */
const LOCALE = "fa-IR";
const TIME_ZONE = "Asia/Tehran";

const tomanFormatter = new Intl.NumberFormat(LOCALE, {
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat(LOCALE);

const ratingFormatter = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const percentFormatter = new Intl.NumberFormat(LOCALE, {
  style: "percent",
  maximumFractionDigits: 0,
});

const signedPercentFormatter = new Intl.NumberFormat(LOCALE, {
  style: "percent",
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});

const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  calendar: "persian",
  timeZone: TIME_ZONE,
  dateStyle: "medium",
});

const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  calendar: "persian",
  timeZone: TIME_ZONE,
  dateStyle: "medium",
  timeStyle: "short",
});

const dayMonthFormatter = new Intl.DateTimeFormat(LOCALE, {
  calendar: "persian",
  timeZone: TIME_ZONE,
  month: "short",
  day: "numeric",
});

/** Formats an integer amount of Toman, e.g. `1250000` → `۱٬۲۵۰٬۰۰۰ تومان`. */
function formatPrice(toman: number) {
  return `${tomanFormatter.format(toman)} تومان`;
}

/** Persian digits with Persian grouping, e.g. `1234` → `۱٬۲۳۴`. */
function formatNumber(value: number) {
  return numberFormatter.format(value);
}

/** A star rating with one decimal, e.g. `4.5` → `۴٫۵`. */
function formatRating(rating: number) {
  return ratingFormatter.format(rating);
}

/**
 * A whole percentage, e.g. `12` → `۱۲٪`. With `signed`, positive values get a
 * `+` and negative ones a `−`; zero has no sign.
 */
function formatPercent(percent: number, { signed = false } = {}) {
  const formatter = signed ? signedPercentFormatter : percentFormatter;
  return formatter.format(percent / 100);
}

/** A Solar Hijri date, e.g. `۱۹ آذر ۱۴۰۵`. */
function formatDate(value: string | number | Date) {
  return dateFormatter.format(new Date(value));
}

/** A Solar Hijri date and Tehran time, e.g. `۱۹ آذر ۱۴۰۵، ۱۵:۳۰`. */
function formatDateTime(value: string | number | Date) {
  return dateTimeFormatter.format(new Date(value));
}

/** A Solar Hijri day and month without the year, e.g. `۱۹ آذر`. */
function formatDayMonth(value: string | number | Date) {
  return dayMonthFormatter.format(new Date(value));
}

function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export {
  formatDate,
  formatDateTime,
  formatDayMonth,
  formatNumber,
  formatPercent,
  formatPrice,
  formatRating,
  pluralize,
};
