import type { Order, OrderAddress, OrderStatus } from "@/features/orders/types";
import type {
  OrderStatus as DbOrderStatus,
  Prisma,
} from "@/prisma/generated/client";

/** Everything `toOrder` reads. */
const orderInclude = {
  items: { orderBy: { createdAt: "asc" } },
  statusEvents: { orderBy: { createdAt: "asc" } },
  payments: { orderBy: { createdAt: "asc" }, take: 1 },
} satisfies Prisma.OrderInclude;

type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

/** Folds the database statuses the shop doesn't use into ones it does. */
function toStatus(status: DbOrderStatus): OrderStatus {
  if (status === "pending") return "processing";
  if (status === "refunded") return "cancelled";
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
    totals: {
      subtotal: row.subtotal,
      discount: row.discountTotal,
      shipping: row.shippingTotal,
      tax: row.taxTotal,
      total: row.total,
    },
    payment: {
      brand: payment?.cardBrand ?? "Card",
      last4: payment?.cardLast4 ?? "",
    },
    // The first event is the order being placed; the timeline starts there.
    statusHistory: row.statusEvents
      .filter((event, index) => index > 0 || event.status !== "processing")
      .map((event) => ({
        status: toStatus(event.status),
        at: event.createdAt.toISOString(),
      })),
  };
  if (row.discountCode) order.discountCode = row.discountCode;
  return order;
}

export { orderInclude, toAddressSnapshot, toOrder, toStatus, type OrderRow };
