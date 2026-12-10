import { findCartId, loadCart } from "@/features/cart/server/cart";
import { computeTotals } from "@/features/cart/utils/totals";
import type { placeOrderSchema } from "@/features/checkout/utils/schema";
import {
  orderInclude,
  toAddressSnapshot,
  toOrder,
} from "@/features/orders/server/mappers";
import { expirePendingOrders } from "@/features/orders/server/status";
import { revalidateCatalog } from "@/features/products/server/revalidate";
import {
  PAYMENT_CALLBACK_PATH,
  PaymentProviderError,
  getPaymentProvider,
} from "@/lib/payments";
import { db } from "@/prisma/db";
import { absoluteUrl } from "@/utils/absoluteUrl";
import type { z } from "zod";

import {
  PER_CUSTOMER_LIMIT_ERROR,
  checkDiscount,
  countRedemptions,
  findDiscountCode,
} from "./discounts";
import { getShippingMethods } from "./shipping";

const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomReference(length: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(
    bytes,
    (byte) => REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length],
  ).join("");
}

/** A checkout problem the shopper can fix; `field` points at the form field. */
class CheckoutError extends Error {
  readonly field: "discountCode" | "shippingMethod" | "cart" | undefined;

  constructor(
    message: string,
    field?: "discountCode" | "shippingMethod" | "cart",
  ) {
    super(message);
    this.field = field;
  }
}

type PlaceOrderInput = z.output<typeof placeOrderSchema>;

/**
 * Turns the shopper's cart into a Pending Payment order: prices come from the
 * database (not the client), the payment gateway is asked for a payment, then
 * one transaction takes stock, redeems the discount and writes the order with
 * a pending Payment row. The cart is emptied afterwards. Returns the order and
 * the gateway URL to send the shopper to.
 *
 * First it cancels expired Pending Payment orders, so stock held by abandoned
 * orders is free again even when the cron job doesn't run.
 */
async function placeOrder(input: PlaceOrderInput, userId: string | null) {
  try {
    await expirePendingOrders();
  } catch (error) {
    // Never block a checkout on the clean-up; the cron job retries it.
    // eslint-disable-next-line no-console
    console.error("Expiring pending orders failed", error);
  }

  const cartId = await findCartId({ userId }, { create: false });
  const cart = await loadCart(cartId);
  if (!cartId || cart.items.length === 0)
    throw new CheckoutError("Your cart is empty", "cart");

  const methods = await getShippingMethods();
  const method = methods.find((entry) => entry.code === input.shippingMethod);
  if (!method)
    throw new CheckoutError("Choose a shipping method", "shippingMethod");

  const redeemer = { userId, email: input.email };
  let discount = null;
  let discountId: string | null = null;
  if (input.discountCode) {
    const code = await findDiscountCode(input.discountCode);
    const lookup = await checkDiscount(
      input.discountCode,
      cart.subtotal,
      code,
      redeemer,
    );
    if (!lookup.ok) throw new CheckoutError(lookup.error, "discountCode");
    discount = lookup.discount;
    discountId = code!.id;
  }

  const totals = computeTotals(cart.subtotal, method, discount);
  const placedAt = new Date();
  const orderId = crypto.randomUUID();
  const orderNumber = `NS-${randomReference(6)}`;

  // Ask the gateway first: if it's down, nothing is written and the cart stays.
  const provider = getPaymentProvider();
  let gatewayPayment;
  try {
    gatewayPayment = await provider.createPayment({
      orderId,
      amountToman: totals.total,
      description: `Order ${orderNumber}`,
      callbackUrl: absoluteUrl(PAYMENT_CALLBACK_PATH),
      mobile: input.recipientMobile,
    });
  } catch (error) {
    if (!(error instanceof PaymentProviderError)) throw error;
    // eslint-disable-next-line no-console
    console.error(error);
    throw new CheckoutError(
      "We couldn’t reach the payment gateway. Please try again in a moment.",
    );
  }

  const order = await db.$transaction(async (tx) => {
    // Take stock first; a line that no longer fits aborts the whole order.
    // Every line is saved with the Variant it took stock from (the Default
    // Variant for a Product without Options), so cancelling can return it.
    const variantIds: string[] = [];
    for (const item of cart.items) {
      const variantId =
        item.variantId ??
        (
          await tx.productVariant.findFirst({
            where: { productId: item.productId, isActive: true },
            orderBy: [{ isDefault: "desc" }, { position: "asc" }],
            select: { id: true },
          })
        )?.id;
      if (!variantId)
        throw new CheckoutError(
          `${item.product.name} is no longer available`,
          "cart",
        );
      const taken = await tx.productVariant.updateMany({
        where: {
          id: variantId,
          OR: [
            { trackInventory: false },
            { allowBackorder: true },
            { stock: { gte: item.quantity } },
          ],
        },
        data: { stock: { decrement: item.quantity } },
      });
      if (taken.count === 0)
        throw new CheckoutError(
          `Only a few of ${item.product.name} are left — update your cart and try again`,
          "cart",
        );
      variantIds.push(variantId);
    }

    if (discountId) {
      // Re-checked inside the transaction so the usage limits can't be
      // overrun. The update also locks the discount row until commit, so a
      // concurrent order with the same code waits here and then counts this
      // order's redemption below.
      const [claimed] = await tx.discount.updateManyAndReturn({
        where: {
          id: discountId,
          isActive: true,
          OR: [
            { usageLimit: null },
            { usageLimit: { gt: tx.discount.fields.usedCount } },
          ],
        },
        data: { usedCount: { increment: 1 } },
        select: { usageLimitPerCustomer: true },
      });
      if (!claimed)
        throw new CheckoutError(
          "That code has been fully redeemed",
          "discountCode",
        );
      const perCustomer = claimed.usageLimitPerCustomer;
      if (
        perCustomer !== null &&
        (await countRedemptions(discountId, redeemer, tx)) >= perCustomer
      )
        throw new CheckoutError(PER_CUSTOMER_LIMIT_ERROR, "discountCode");
    }

    const created = await tx.order.create({
      data: {
        id: orderId,
        number: orderNumber,
        userId,
        email: input.email,
        status: "pending",
        paymentStatus: "pending",
        subtotal: totals.subtotal,
        discountTotal: totals.discount,
        shippingTotal: totals.shipping,
        total: totals.total,
        discountId,
        discountCode: discount?.code ?? null,
        shippingMethodId: (
          await tx.shippingMethod.findUnique({
            where: { code: method.code },
            select: { id: true },
          })
        )?.id,
        shippingMethodName: method.name,
        shippingAddress: toAddressSnapshot(input),
        createdAt: placedAt,
        items: {
          create: cart.items.map((item, index) => ({
            productId: item.productId,
            variantId: variantIds[index]!,
            productName: item.product.name,
            productSlug: item.product.slug,
            brandName: item.product.brand || null,
            variantTitle: item.variant?.title ?? "",
            options: item.variant
              ? (item.product.options ?? []).map((option, index) => ({
                  name: option.name,
                  value: item.variant!.values[index] ?? "",
                }))
              : [],
            sku: item.variant?.sku ?? null,
            image: item.product.images[0] ?? null,
            unitPrice: item.unitPrice,
            quantity: item.quantity,
            lineTotal: item.lineTotal,
          })),
        },
        statusEvents: {
          create: {
            status: "pending",
            note: "Order placed",
            actorId: userId,
          },
        },
        payments: {
          create: {
            provider: provider.name,
            providerReference: gatewayPayment.reference,
            status: "pending",
            amount: totals.total,
          },
        },
      },
    });

    if (discountId)
      await tx.discountRedemption.create({
        data: {
          discountId,
          orderId: created.id,
          userId,
          email: input.email,
          amount: totals.discount,
        },
      });

    await tx.cartItem.deleteMany({ where: { cartId } });

    return tx.order.findUniqueOrThrow({
      where: { id: created.id },
      include: orderInclude,
    });
  });

  // Stock changed.
  revalidateCatalog();
  return { order: toOrder(order), redirectUrl: gatewayPayment.redirectUrl };
}

export { CheckoutError, placeOrder };
