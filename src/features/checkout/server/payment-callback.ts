import { cancelUnpaidOrder } from "@/features/orders/server/status";
import {
  PAYMENT_EXPIRED_NOTE,
  PAYMENT_FAILED_NOTE,
  paymentDeadline,
} from "@/features/orders/utils/payment-deadline";
import { revalidateCatalog } from "@/features/products/server/revalidate";
import {
  type PaymentProvider,
  PaymentProviderError,
  getPaymentProvider,
} from "@/lib/payments";
import { db } from "@/prisma/db";
import type { OrderStatus as DbOrderStatus } from "@/prisma/generated/client";

type CallbackResult =
  /** Verified now, or by an earlier callback. */
  | { outcome: "paid"; orderId: string }
  /** The gateway says it wasn't paid; the Order is Cancelled. */
  | { outcome: "failed"; orderId: string }
  /**
   * The Order had already run out of time, so the payment was not verified
   * (Zarinpal returns an unverified payment to the payer by itself).
   */
  | { outcome: "expired"; orderId: string }
  /** The gateway couldn't be asked; the Payment stays pending. */
  | { outcome: "unverified"; orderId: string }
  /** No Payment of this provider matches the callback. */
  | { outcome: "unknown" };

const PAID_ORDER_STATUSES: DbOrderStatus[] = [
  "processing",
  "shipped",
  "delivered",
];

/** Verifying talks to the gateway (10 s timeout) while the Order row is locked. */
const VERIFY_TRANSACTION_TIMEOUT_MS = 30_000;

/**
 * Settles a Payment when the gateway sends the buyer back. The Payment is
 * found by the provider's reference and verified with the gateway against the
 * amount stored on it (never the callback's):
 *
 * - paid: the Payment is marked paid and its Order moves from Pending Payment
 *   to Processing;
 * - failed: the Payment is marked failed and the Order is Cancelled, its stock
 *   and discount returned;
 * - the Order already expired (or is past its deadline): the payment is not
 *   verified at all, the Payment is marked failed and the Order Cancelled.
 *
 * The Order row is locked (`FOR UPDATE`) from before verifying until the
 * outcome is written, so `expirePendingOrders` can't cancel an Order whose
 * payment is being verified, and two callbacks for the same Payment run one
 * after the other. A Payment that is no longer pending is never verified
 * again.
 */
async function handlePaymentCallback(
  params: URLSearchParams,
  provider: PaymentProvider = getPaymentProvider(),
  now: () => Date = () => new Date(),
): Promise<CallbackResult> {
  const reference = provider.callbackReference(params);
  if (!reference) return { outcome: "unknown" };

  const found = await db.payment.findUnique({
    where: {
      provider_providerReference: {
        provider: provider.name,
        providerReference: reference,
      },
    },
    select: { id: true, orderId: true },
  });
  if (!found) return { outcome: "unknown" };
  const { orderId } = found;

  const result = await db.$transaction(
    async (tx): Promise<CallbackResult & { cancelled?: boolean }> => {
      const [order] = await tx.$queryRaw<
        { status: DbOrderStatus; created_at: Date }[]
      >`SELECT status, created_at FROM "order" WHERE id = ${orderId}::uuid FOR UPDATE`;
      // Read after taking the lock, so an earlier callback's outcome is seen.
      const payment = await tx.payment.findUniqueOrThrow({
        where: { id: found.id },
      });
      if (!order) return { outcome: "unknown" };

      if (payment.status !== "pending") {
        if (
          payment.status !== "failed" ||
          PAID_ORDER_STATUSES.includes(order.status)
        )
          return { outcome: "paid", orderId };
        return payment.failureReason === PAYMENT_EXPIRED_NOTE
          ? { outcome: "expired", orderId }
          : { outcome: "failed", orderId };
      }

      // Paid through another attempt: don't take the money twice.
      if (PAID_ORDER_STATUSES.includes(order.status)) {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "failed", failureReason: "Order was already paid" },
        });
        return { outcome: "paid", orderId };
      }

      // Too late: don't verify, so the gateway gives the money back.
      if (
        order.status !== "pending" ||
        now() >= paymentDeadline(order.created_at)
      ) {
        await tx.payment.updateMany({
          where: { id: payment.id, status: "pending" },
          data: { status: "failed", failureReason: PAYMENT_EXPIRED_NOTE },
        });
        const cancelled = await cancelUnpaidOrder(
          tx,
          orderId,
          PAYMENT_EXPIRED_NOTE,
        );
        return { outcome: "expired", orderId, cancelled };
      }

      let verified;
      try {
        verified = await provider.verifyPayment({
          reference,
          amountToman: payment.amount,
          callbackParams: params,
        });
      } catch (error) {
        if (!(error instanceof PaymentProviderError)) throw error;
        // eslint-disable-next-line no-console
        console.error(error);
        return { outcome: "unverified", orderId };
      }

      if (verified.status === "failed") {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "failed", failureReason: verified.failureReason },
        });
        await cancelUnpaidOrder(tx, orderId, PAYMENT_FAILED_NOTE);
        return { outcome: "failed", orderId, cancelled: true };
      }

      const last4 = verified.cardPan?.replace(/\D/g, "").slice(-4);
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "paid",
          transactionId: verified.transactionId ?? null,
          cardLast4: last4?.length === 4 ? last4 : null,
        },
      });
      await tx.order.update({
        where: { id: orderId },
        data: { status: "processing", paymentStatus: "paid" },
      });
      await tx.orderStatusEvent.create({
        data: { orderId, status: "processing", note: "Payment received" },
      });
      return { outcome: "paid", orderId };
    },
    { timeout: VERIFY_TRANSACTION_TIMEOUT_MS },
  );

  const { cancelled, ...outcome } = result;
  // Stock went back.
  if (cancelled) revalidateCatalog();
  return outcome;
}

/** Where the buyer goes after the callback. */
function callbackRedirectPath(result: CallbackResult) {
  switch (result.outcome) {
    case "paid":
      return `/checkout/success?order=${result.orderId}`;
    case "expired":
      return `/checkout/payment-failed?order=${result.orderId}&reason=expired`;
    case "failed":
    case "unverified":
      return `/checkout/payment-failed?order=${result.orderId}`;
    case "unknown":
      return "/checkout/payment-failed";
  }
}

export { callbackRedirectPath, handlePaymentCallback, type CallbackResult };
