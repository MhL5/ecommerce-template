import type { Order } from "@/features/orders/types";
import { describe, expect, it } from "vitest";

import { getOrderTimeline } from "./timeline";

function order(
  status: Order["status"],
  statusHistory: Order["statusHistory"] = [],
  extra: Partial<Order> = {},
): Order {
  return {
    status,
    statusHistory,
    createdAt: "2026-12-01T10:00:00.000Z",
    ...extra,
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

  it("shows the Tracking Code under the shipped step", () => {
    const shipped = getOrderTimeline(
      order("shipped", [], { trackingCode: "RR123456789IR" }),
    )[2];
    expect(shipped).toMatchObject({
      status: "shipped",
      detail: "Tracking code RR123456789IR",
    });
  });

  it("adds Refunded after Delivered for a refunded delivered order", () => {
    const refundedAt = "2026-12-09T10:00:00.000Z";
    const timeline = steps(
      order("refunded", [
        { status: "shipped", at: "2026-12-02T10:00:00.000Z" },
        { status: "delivered", at: "2026-12-05T10:00:00.000Z" },
        { status: "refunded", at: refundedAt },
      ]),
    );
    expect(timeline.map((step) => step.status)).toEqual([
      "pending",
      "processing",
      "shipped",
      "delivered",
      "refunded",
    ]);
    expect(timeline.every((step) => step.done)).toBe(true);
    expect(timeline.at(-1)?.at).toBe(refundedAt);
  });

  it("adds Refunded after Cancelled for a refunded cancelled order", () => {
    expect(
      steps(
        order("refunded", [
          { status: "cancelled", at: "2026-12-01T12:00:00.000Z" },
          { status: "refunded", at: "2026-12-02T12:00:00.000Z" },
        ]),
      ).map((step) => step.status),
    ).toEqual(["pending", "cancelled", "refunded"]);
  });
});
