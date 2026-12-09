const tomanFormatter = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
});

/** Formats an integer amount of Toman, e.g. `1250000` → `۱٬۲۵۰٬۰۰۰ تومان`. */
function formatPrice(toman: number) {
  return `${tomanFormatter.format(toman)} تومان`;
}

function formatDate(value: string | number | Date) {
  return dateFormatter.format(new Date(value));
}

function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export { formatDate, formatPrice, pluralize };
