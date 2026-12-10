import type { PublicUser } from "@/features/auth/types";
import type { Order } from "@/features/orders/types";
import { describe, expect, it } from "vitest";

import { buildCustomerRows } from "./customers";

function user(overrides: Partial<PublicUser>): PublicUser {
  return {
    id: "u1",
    name: "09121234567",
    mobile: "09121234567",
    email: null,
    role: "customer",
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function order(overrides: Partial<Order>): Order {
  return {
    id: crypto.randomUUID(),
    number: "NS-1",
    createdAt: "2026-02-01T00:00:00.000Z",
    status: "processing",
    userId: null,
    email: "guest@example.test",
    items: [],
    shippingAddress: {
      recipientName: "Guest Person",
      recipientMobile: "09130000000",
      province: "تهران",
      city: "تهران",
      streetAddress: "—",
      postalCode: "1234567890",
    },
    shippingMethod: "Standard",
    totals: { subtotal: 100, discount: 0, shipping: 0, total: 100 },
    payment: { status: "paid" },
    statusHistory: [],
    ...overrides,
  };
}

describe("buildCustomerRows", () => {
  it("names accounts by mobile number until they give a name", () => {
    const [row] = buildCustomerRows([user({})], []);
    expect(row).toMatchObject({
      name: "0912 123 4567",
      contact: "0912 123 4567",
      kind: "account",
    });
  });

  it("matches orders by account, or by the account's profile email", () => {
    const rows = buildCustomerRows(
      [user({ name: "Sara", email: "sara@example.test" })],
      [
        order({ userId: "u1", email: "sara@example.test" }),
        order({ email: "SARA@example.test" }),
        order({ email: "guest@example.test" }),
      ],
    );
    expect(rows.map((row) => [row.kind, row.name, row.orders])).toEqual([
      ["account", "Sara", 2],
      ["guest", "Guest Person", 1],
    ]);
    expect(rows[0]!.ordersQuery).toBe("sara@example.test");
  });
});
