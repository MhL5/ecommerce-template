import type { PublicUser } from "@/features/auth/types";
import { contactLine, displayName } from "@/features/auth/utils/user";
import type { Order } from "@/features/orders/types";

type CustomerRow = {
  key: string;
  name: string;
  /** Shown under the name: an account's mobile number, a Guest's email. */
  contact: string;
  /** Everything the search box matches. */
  searchText: string;
  /** What the "Orders" button searches the orders list for. */
  ordersQuery: string;
  kind: "account" | "guest";
  role: PublicUser["role"] | null;
  joined: string | null;
  orders: number;
  /** Toman, excluding cancelled and refunded orders. */
  spent: number;
  lastOrder: string | null;
};

/**
 * One row per account plus one per guest email. Orders are matched to an
 * account by user id, or by email for guest checkouts with the email on an
 * account's profile.
 */
function buildCustomerRows(
  users: PublicUser[],
  orders: Order[],
): CustomerRow[] {
  const byUserId = new Map<string, CustomerRow>();
  const byEmail = new Map<string, CustomerRow>();

  for (const user of users) {
    const row: CustomerRow = {
      key: user.id,
      name: displayName(user),
      contact: contactLine(user),
      searchText: [user.name, user.mobile, user.email].join(" "),
      ordersQuery: user.mobile ?? user.email ?? "",
      kind: "account",
      role: user.role,
      joined: user.createdAt,
      orders: 0,
      spent: 0,
      lastOrder: null,
    };
    byUserId.set(user.id, row);
    if (user.email) byEmail.set(user.email.toLowerCase(), row);
  }

  // Newest first, so a row's orders query is its latest checkout email.
  const newestFirst = [...orders].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  for (const order of newestFirst) {
    const email = order.email.toLowerCase();
    let row =
      (order.userId && byUserId.get(order.userId)) || byEmail.get(email);
    if (!row) {
      row = {
        key: `guest:${email}`,
        name: order.shippingAddress.recipientName.trim(),
        contact: order.email,
        searchText: [
          order.shippingAddress.recipientName,
          order.email,
          order.shippingAddress.recipientMobile,
        ].join(" "),
        ordersQuery: order.email,
        kind: "guest",
        role: null,
        joined: null,
        orders: 0,
        spent: 0,
        lastOrder: null,
      };
      byEmail.set(email, row);
    }
    // Orders are searched by checkout email; an account's mobile number
    // isn't on its orders.
    if (row.orders === 0 && row.kind === "account")
      row.ordersQuery = order.email;
    row.orders++;
    if (
      order.status !== "cancelled" &&
      order.status !== "refunded" &&
      order.status !== "pending"
    )
      row.spent += order.totals.total;
    if (!row.lastOrder || order.createdAt > row.lastOrder) {
      row.lastOrder = order.createdAt;
    }
  }

  const rows = new Set([...byUserId.values(), ...byEmail.values()]);
  return [...rows].sort(
    (a, b) => b.spent - a.spent || a.name.localeCompare(b.name),
  );
}

export { buildCustomerRows, type CustomerRow };
