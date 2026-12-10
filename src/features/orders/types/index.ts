/**
 * Statuses the shop uses: placed orders start `pending` (Pending Payment) and
 * move to `processing` once the payment is verified. A cancelled or delivered
 * order becomes `refunded` once an Admin records the money as returned.
 */
type OrderStatus =
  "pending" | "processing" | "shipped" | "delivered" | "cancelled" | "refunded";

/** Statuses an Admin or customer can move an order to (not `pending`). */
type ManualOrderStatus = Exclude<OrderStatus, "pending">;

/** Where the order's latest payment attempt stands. */
type OrderPaymentStatus = "pending" | "paid" | "failed" | "refunded";

/** A status change after the order was placed (`order_status_event`). */
type OrderStatusEvent = {
  status: OrderStatus;
  at: string;
  /** e.g. the bank reference an Admin noted when refunding. */
  note?: string;
};

/** Snapshot of a product at purchase time, so old orders stay accurate. */
type OrderItem = {
  /** `null` once the product is deleted. */
  productId: string | null;
  variantId?: string;
  /** e.g. "Black / M". */
  variantTitle?: string;
  slug: string;
  name: string;
  brand: string;
  image: string;
  /** Unit price in Toman. */
  price: number;
  quantity: number;
};

/** An Iranian delivery address. */
type OrderAddress = {
  recipientName: string;
  /** Normalised to `09XXXXXXXXX`. */
  recipientMobile: string;
  /** One of `IRAN_PROVINCES`, in Persian. */
  province: string;
  city: string;
  /** Street, alley, building number, unit… as one free-text line. */
  streetAddress: string;
  /** 10 ASCII digits. */
  postalCode: string;
};

type Order = {
  id: string;
  /** Human-friendly reference shown to customers, e.g. `NS-4F7K2Q`. */
  number: string;
  createdAt: string;
  status: OrderStatus;
  /** Account that placed the order, or `null` for guest checkout. */
  userId: string | null;
  email: string;
  items: OrderItem[];
  shippingAddress: OrderAddress;
  /** Name of the shipping method at checkout, e.g. "Express". */
  shippingMethod: string;
  /** Set once the order ships. */
  trackingCode?: string;
  /** Free-text delivery company name, if the Admin gave one when shipping. */
  deliveryCompany?: string;
  totals: {
    subtotal: number;
    /** Toman off from a discount code (0 when none was used). */
    discount: number;
    shipping: number;
    total: number;
  };
  /** Code applied at checkout, e.g. `WELCOME10`. */
  discountCode?: string;
  payment: {
    status: OrderPaymentStatus;
    /** Last four digits of the card, once the gateway reports it. */
    last4?: string;
    /** The gateway's reference for a verified payment. */
    transactionId?: string;
  };
  /** Status changes after the order was placed, oldest first. */
  statusHistory: OrderStatusEvent[];
};

export type {
  ManualOrderStatus,
  Order,
  OrderAddress,
  OrderItem,
  OrderPaymentStatus,
  OrderStatus,
  OrderStatusEvent,
};
