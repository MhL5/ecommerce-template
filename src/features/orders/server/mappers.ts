import type {
  Order,
  OrderAddress,
  OrderPaymentStatus,
  OrderStatus,
} from "@/features/orders/types";
import type {
  OrderStatus as DbOrderStatus,
  PaymentStatus as DbPaymentStatus,
  Prisma,
} from "@/prisma/generated/client";

/** Everything `toOrder` reads. */
const orderInclude = {
  items: { orderBy: { createdAt: "asc" } },
  statusEvents: { orderBy: { createdAt: "asc" } },
  // The latest payment attempt.
  payments: { orderBy: { createdAt: "desc" }, take: 1 },
} satisfies Prisma.OrderInclude;

type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

/** The shop uses every database status (`refunded` included). */
function toStatus(status: DbOrderStatus): OrderStatus {
  return status;
}

function toPaymentStatus(status: DbPaymentStatus): OrderPaymentStatus {
  if (status === "authorized") return "pending";
  if (status === "partially_refunded") return "refunded";
  return status;
}

/** Reads an address snapshot (`order.shipping_address`). */
function toOrderAddress(json: Prisma.JsonValue): OrderAddress {
  const value = (json ?? {}) as Record<string, string | null | undefined>;
  const text = (key: string) => value[key] ?? "";
  return {
    recipientName: text("recipientName"),
    recipientMobile: text("recipientMobile"),
    province: text("province"),
    city: text("city"),
    streetAddress: text("streetAddress"),
    postalCode: text("postalCode"),
  };
}

/** The other way round, for checkout. */
function toAddressSnapshot(address: OrderAddress): OrderAddress {
  return {
    recipientName: address.recipientName,
    recipientMobile: address.recipientMobile,
    province: address.province,
    city: address.city,
    streetAddress: address.streetAddress,
    postalCode: address.postalCode,
  };
}

function toOrder(row: OrderRow): Order {
  const payment = row.payments[0];
  const order: Order = {
    id: row.id,
    number: row.number,
    createdAt: row.createdAt.toISOString(),
    status: toStatus(row.status),
    userId: row.userId,
    email: row.email,
    items: row.items.map((item) => ({
      productId: item.productId,
      ...(item.variantTitle && item.variantId
        ? { variantId: item.variantId, variantTitle: item.variantTitle }
        : {}),
      slug: item.productSlug,
      name: item.productName,
      brand: item.brandName ?? "",
      image: item.image ?? "",
      price: item.unitPrice,
      quantity: item.quantity,
    })),
    shippingAddress: toOrderAddress(row.shippingAddress),
    shippingMethod: row.shippingMethodName,
    ...(row.trackingCode ? { trackingCode: row.trackingCode } : {}),
    ...(row.deliveryCompany ? { deliveryCompany: row.deliveryCompany } : {}),
    totals: {
      subtotal: row.subtotal,
      discount: row.discountTotal,
      shipping: row.shippingTotal,
      total: row.total,
    },
    payment: {
      status: toPaymentStatus(payment?.status ?? row.paymentStatus),
      ...(payment?.cardLast4 ? { last4: payment.cardLast4 } : {}),
      ...(payment?.transactionId
        ? { transactionId: payment.transactionId }
        : {}),
    },
    // The first event is the order being placed (`pending`; `processing` on
    // older orders); the timeline starts there.
    statusHistory: row.statusEvents
      .filter(
        (event, index) =>
          index > 0 ||
          (event.status !== "pending" && event.status !== "processing"),
      )
      .map((event) => ({
        status: toStatus(event.status),
        at: event.createdAt.toISOString(),
        // Only the refund note is meant for the buyer; other notes are
        // internal ("Cancelled and restocked", …).
        ...(event.status === "refunded" && event.note
          ? { note: event.note }
          : {}),
      })),
  };
  if (row.discountCode) order.discountCode = row.discountCode;
  return order;
}

export {
  orderInclude,
  toAddressSnapshot,
  toOrder,
  toPaymentStatus,
  toStatus,
  type OrderRow,
};
