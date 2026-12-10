import { findCartId, loadCart } from "@/features/cart/server/cart";
import { computeTotals } from "@/features/cart/utils/totals";
import type { placeOrderSchema } from "@/features/checkout/utils/schema";
import {
  orderInclude,
  toAddressSnapshot,
  toOrder,
} from "@/features/orders/server/mappers";
import { revalidateCatalog } from "@/features/products/server/revalidate";
import { exceedsMoneyLimit } from "@/lib/money";
import { db } from "@/prisma/db";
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

const ORDER_TOO_LARGE_ERROR =
  "This order is too large to pay online; please split it";

type PlaceOrderInput = z.output<typeof placeOrderSchema>;

/**
 * Turns the shopper's cart into an order in one transaction: prices come from
 * the database (not the client), stock is checked and taken, the discount is
 * validated and redeemed, and a mock payment keeps only the card's brand and
 * last four digits. The cart is emptied afterwards.
 */
async function placeOrder(input: PlaceOrderInput, userId: string | null) {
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
  // Money columns are int4; fail with a clear message, not "out of range".
  if (
    exceedsMoneyLimit([
      totals.subtotal,
      totals.total,
      ...cart.items.map((item) => item.lineTotal),
    ])
  )
    throw new CheckoutError(ORDER_TOO_LARGE_ERROR, "cart");
  const placedAt = new Date();

  const order = await db.$transaction(async (tx) => {
    // Take stock first; a line that no longer fits aborts the whole order.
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
        number: `NS-${randomReference(6)}`,
        userId,
        email: input.email,
        status: "processing",
        paymentStatus: "paid",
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
          create: cart.items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId ?? null,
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
            status: "processing",
            note: "Order placed",
            actorId: userId,
          },
        },
        payments: {
          create: {
            provider: "mock",
            providerReference: `mock_${crypto.randomUUID()}`,
            status: "paid",
            amount: totals.total,
            cardBrand: input.card.brand,
            cardLast4: input.card.last4,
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
  return toOrder(order);
}

export { CheckoutError, ORDER_TOO_LARGE_ERROR, placeOrder };
