/**
 * How long a Pending Payment order holds its stock. After that it is
 * Cancelled and the stock goes back (`expirePendingOrders`).
 */
const PENDING_PAYMENT_TTL_MINUTES = 30;

/** Status event note and Payment failure reason for an order that ran out of time. */
const PAYMENT_EXPIRED_NOTE = `Payment not received within ${PENDING_PAYMENT_TTL_MINUTES} minutes`;

/** Status event note for an order cancelled because the gateway said it wasn't paid. */
const PAYMENT_FAILED_NOTE = "Payment failed";

/** When a Pending Payment order placed at `placedAt` expires. */
function paymentDeadline(placedAt: Date | string) {
  return new Date(
    new Date(placedAt).getTime() + PENDING_PAYMENT_TTL_MINUTES * 60_000,
  );
}

/** Orders placed at or before this moment have expired by `now`. */
function expiryCutoff(now: Date) {
  return new Date(now.getTime() - PENDING_PAYMENT_TTL_MINUTES * 60_000);
}

export {
  expiryCutoff,
  PAYMENT_EXPIRED_NOTE,
  PAYMENT_FAILED_NOTE,
  paymentDeadline,
  PENDING_PAYMENT_TTL_MINUTES,
};
