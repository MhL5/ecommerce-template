import {
  type PaymentProvider,
  PaymentProviderError,
  getPaymentProvider,
} from "@/lib/payments";
import { db } from "@/prisma/db";

type CallbackResult =
  /** Verified now, or by an earlier callback. */
  | { outcome: "paid"; orderId: string }
  /** The gateway says it wasn't paid. */
  | { outcome: "failed"; orderId: string }
  /** The gateway couldn't be asked; the Payment stays pending. */
  | { outcome: "unverified"; orderId: string }
  /** No Payment of this provider matches the callback. */
  | { outcome: "unknown" };

/**
 * Settles a Payment when the gateway sends the buyer back. The Payment is
 * found by the provider's reference and verified with the gateway against the
 * amount stored on it (never the callback's). Then, in one transaction, it is
 * marked paid and its Order moves from Pending Payment to Processing.
 *
 * Idempotent: a Payment that is no longer pending is not verified again, and
 * the paid / failed updates only apply to a pending row, so two concurrent
 * callbacks can't both move the Order.
 */
async function handlePaymentCallback(
  params: URLSearchParams,
  provider: PaymentProvider = getPaymentProvider(),
): Promise<CallbackResult> {
  const reference = provider.callbackReference(params);
  if (!reference) return { outcome: "unknown" };

  const payment = await db.payment.findUnique({
    where: {
      provider_providerReference: {
        provider: provider.name,
        providerReference: reference,
      },
    },
  });
  if (!payment) return { outcome: "unknown" };
  const { orderId } = payment;

  if (payment.status === "failed") return { outcome: "failed", orderId };
  if (payment.status !== "pending") return { outcome: "paid", orderId };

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
    await db.$transaction([
      db.payment.updateMany({
        where: { id: payment.id, status: "pending" },
        data: { status: "failed", failureReason: verified.failureReason },
      }),
      // The Order stays Pending Payment; only its payment status changes.
      db.order.updateMany({
        where: { id: orderId, status: "pending", paymentStatus: "pending" },
        data: { paymentStatus: "failed" },
      }),
    ]);
    return { outcome: "failed", orderId };
  }

  const last4 = verified.cardPan?.replace(/\D/g, "").slice(-4);
  await db.$transaction(async (tx) => {
    const settled = await tx.payment.updateMany({
      where: { id: payment.id, status: "pending" },
      data: {
        status: "paid",
        transactionId: verified.transactionId ?? null,
        cardLast4: last4?.length === 4 ? last4 : null,
      },
    });
    // Another callback for the same payment got here first.
    if (settled.count === 0) return;

    const moved = await tx.order.updateMany({
      where: { id: orderId, status: "pending" },
      data: { status: "processing", paymentStatus: "paid" },
    });
    if (moved.count === 0) {
      // eslint-disable-next-line no-console
      console.error(
        `Payment ${payment.id} was verified but order ${orderId} is no longer Pending Payment`,
      );
      return;
    }
    await tx.orderStatusEvent.create({
      data: { orderId, status: "processing", note: "Payment received" },
    });
  });
  return { outcome: "paid", orderId };
}

/** Where the buyer goes after the callback. */
function callbackRedirectPath(result: CallbackResult) {
  switch (result.outcome) {
    case "paid":
      return `/checkout/success?order=${result.orderId}`;
    case "failed":
    case "unverified":
      return `/checkout/payment-failed?order=${result.orderId}`;
    case "unknown":
      return "/checkout/payment-failed";
  }
}

export { callbackRedirectPath, handlePaymentCallback, type CallbackResult };
