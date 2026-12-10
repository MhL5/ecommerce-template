/**
 * The largest amount of Toman the app stores or charges. Money columns are
 * Postgres `int4` (max 2,147,483,647), so anything above this would fail in
 * the database with an "out of range" error instead of a clear message.
 */
const MAX_MONEY_TOMAN = 2_000_000_000;

/** True when any of `amounts` (Toman) is above `MAX_MONEY_TOMAN`. */
function exceedsMoneyLimit(amounts: readonly number[]): boolean {
  return amounts.some((amount) => amount > MAX_MONEY_TOMAN);
}

export { exceedsMoneyLimit, MAX_MONEY_TOMAN };
