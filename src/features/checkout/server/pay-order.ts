import { toOrderAddress } from "@/features/orders/server/mappers";
import { paymentDeadline } from "@/features/orders/utils/payment-deadline";
import {
  PAYMENT_CALLBACK_PATH,
  PaymentProviderError,
  getPaymentProvider,
} from "@/lib/payments";
import { db } from "@/prisma/db";
import { absoluteUrl } from "@/utils/absoluteUrl";

import { CheckoutError } from "./place-order";

const NOT_PAYABLE = "This order can no longer be paid";

/** Reason on a pending Payment replaced by a newer attempt. */
const SUPERSEDED_REASON = "Replaced by a new payment attempt";

/**
 * Starts a new payment attempt for a Pending Payment order that hasn't
 * expired yet ("Pay now" on the order page) and returns the gateway URL.
 *
 * Its owner can pay it, and a Guest order can be paid by anyone holding its
 * id (as `orders.byId` shows it). The earlier pending attempt is failed, so
 * at most one Payment per order is ever pending; if the buyer still finishes
 * that one at the gateway, its callback won't verify it and the gateway
 * returns the money.
 */
async function payOrder(orderId: string, userId: string | null) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      number: true,
      userId: true,
      status: true,
      total: true,
      createdAt: true,
      shippingAddress: true,
    },
  });
  if (!order || (order.userId !== null && order.userId !== userId)) return null;
  if (
    order.status !== "pending" ||
    new Date() >= paymentDeadline(order.createdAt)
  )
    throw new CheckoutError(NOT_PAYABLE);

  const provider = getPaymentProvider();
  let gatewayPayment;
  try {
    gatewayPayment = await provider.createPayment({
      orderId: order.id,
      amountToman: order.total,
      description: `Order ${order.number}`,
      callbackUrl: absoluteUrl(PAYMENT_CALLBACK_PATH),
      mobile:
        toOrderAddress(order.shippingAddress).recipientMobile || undefined,
    });
  } catch (error) {
    if (!(error instanceof PaymentProviderError)) throw error;
    // eslint-disable-next-line no-console
    console.error(error);
    throw new CheckoutError(
      "We couldn’t reach the payment gateway. Please try again in a moment.",
    );
  }

  await db.$transaction(async (tx) => {
    // Same lock as the callback and the expiry sweep take.
    const [locked] = await tx.$queryRaw<{ status: string; created_at: Date }[]>`
      SELECT status, created_at FROM "order" WHERE id = ${order.id}::uuid FOR UPDATE`;
    if (
      locked?.status !== "pending" ||
      new Date() >= paymentDeadline(locked.created_at)
    )
      throw new CheckoutError(NOT_PAYABLE);
    await tx.payment.updateMany({
      where: { orderId: order.id, status: "pending" },
      data: { status: "failed", failureReason: SUPERSEDED_REASON },
    });
    await tx.payment.create({
      data: {
        orderId: order.id,
        provider: provider.name,
        providerReference: gatewayPayment.reference,
        status: "pending",
        amount: order.total,
      },
    });
    await tx.order.update({
      where: { id: order.id },
      data: { paymentStatus: "pending" },
    });
  });

  return { redirectUrl: gatewayPayment.redirectUrl };
}

export { payOrder };
