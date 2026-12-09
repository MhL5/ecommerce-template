/**
 * Statuses the shop uses: placed orders start `processing`. (The database
 * also knows `pending` and `refunded`; the API reports those as
 * `processing` and `cancelled`.)
 */
type OrderStatus = "processing" | "shipped" | "delivered" | "cancelled";

/** A status change after the order was placed (`order_status_event`). */
type OrderStatusEvent = { status: OrderStatus; at: string };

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
  /** Unit price in cents. */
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
  totals: {
    subtotal: number;
    /** Cents off from a discount code (0 when none was used). */
    discount: number;
    shipping: number;
    tax: number;
    total: number;
  };
  /** Code applied at checkout, e.g. `WELCOME10`. */
  discountCode?: string;
  payment: { brand: string; last4: string };
  /** Status changes after the order was placed, oldest first. */
  statusHistory: OrderStatusEvent[];
};

export type { Order, OrderAddress, OrderItem, OrderStatus, OrderStatusEvent };
