import type { Order } from "@/features/orders/types";
import { describe, expect, it } from "vitest";

import { getOrderTimeline } from "./timeline";

function order(
  status: Order["status"],
  statusHistory: Order["statusHistory"] = [],
): Order {
  return {
    status,
    statusHistory,
    createdAt: "2026-12-01T10:00:00.000Z",
  } as Order;
}

const steps = (value: Order) =>
  getOrderTimeline(value).map(({ status, done, at }) => ({
    status,
    done,
    at,
  }));

describe("getOrderTimeline", () => {
  it("shows a Pending Payment order as placed but not paid", () => {
    expect(steps(order("pending"))).toEqual([
      { status: "pending", done: true, at: "2026-12-01T10:00:00.000Z" },
      { status: "processing", done: false, at: undefined },
      { status: "shipped", done: false, at: undefined },
      { status: "delivered", done: false, at: undefined },
    ]);
  });

  it("dates the paid step from its status event", () => {
    const paidAt = "2026-12-01T10:05:00.000Z";
    expect(
      steps(order("processing", [{ status: "processing", at: paidAt }]))[1],
    ).toEqual({ status: "processing", done: true, at: paidAt });
  });

  it("falls back to the order date for orders paid at checkout", () => {
    expect(steps(order("shipped"))[1]).toEqual({
      status: "processing",
      done: true,
      at: "2026-12-01T10:00:00.000Z",
    });
  });

  it("goes placed → cancelled for a cancelled order", () => {
    expect(steps(order("cancelled")).map((step) => step.status)).toEqual([
      "pending",
      "cancelled",
    ]);
  });
});
