import type {
  ManualOrderStatus,
  OrderPaymentStatus,
  OrderStatus,
} from "@/features/orders/types";
import { describe, expect, it } from "vitest";

import { STATUS_FLOW, canRefund, checkTransition } from "./status";

const statuses: OrderStatus[] = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
];
const manual = statuses.filter(
  (status): status is ManualOrderStatus => status !== "pending",
);

function check(
  from: OrderStatus,
  to: ManualOrderStatus,
  {
    trackingCode = "RR123456789IR",
    paymentStatus = "paid",
  }: { trackingCode?: string; paymentStatus?: OrderPaymentStatus } = {},
) {
  return checkTransition({ from, to, trackingCode, paymentStatus });
}

describe("checkTransition", () => {
  it("allows exactly the manual steps of the status flow", () => {
    const allowed = statuses.flatMap((from) =>
      manual.filter((to) => check(from, to).ok).map((to) => `${from} → ${to}`),
    );
    expect(allowed).toEqual([
      "processing → shipped",
      "processing → cancelled",
      "shipped → delivered",
      "delivered → refunded",
      "cancelled → refunded",
    ]);
  });

  it("keeps Pending Payment and Refunded orders out of manual changes", () => {
    expect(STATUS_FLOW.pending).toEqual([]);
    expect(STATUS_FLOW.refunded).toEqual([]);
  });

  it("refuses to ship without a Tracking Code", () => {
    expect(check("processing", "shipped", { trackingCode: "" })).toEqual({
      ok: false,
      reason: "tracking-code-required",
    });
    expect(check("processing", "shipped", { trackingCode: "   " })).toEqual({
      ok: false,
      reason: "tracking-code-required",
    });
    expect(check("processing", "shipped")).toEqual({ ok: true });
  });

  it("reports an invalid step before a missing Tracking Code", () => {
    expect(check("delivered", "shipped", { trackingCode: "" })).toEqual({
      ok: false,
      reason: "invalid-transition",
    });
  });

  it("refuses to refund from Processing or Shipped", () => {
    for (const from of ["processing", "shipped"] as const)
      expect(check(from, "refunded")).toEqual({
        ok: false,
        reason: "invalid-transition",
      });
  });

  it("refunds only an order whose money arrived", () => {
    expect(
      check("cancelled", "refunded", { paymentStatus: "refunded" }).ok,
    ).toBe(true);
    expect(check("delivered", "refunded", { paymentStatus: "paid" }).ok).toBe(
      true,
    );
    for (const paymentStatus of ["pending", "failed"] as const)
      expect(check("cancelled", "refunded", { paymentStatus })).toEqual({
        ok: false,
        reason: "not-paid",
      });
  });
});

describe("canRefund", () => {
  it("offers a refund for a paid cancelled or delivered order only", () => {
    const order = (status: OrderStatus, payment: OrderPaymentStatus) => ({
      status,
      payment: { status: payment },
    });
    expect(canRefund(order("delivered", "paid"))).toBe(true);
    expect(canRefund(order("cancelled", "refunded"))).toBe(true);
    expect(canRefund(order("cancelled", "failed"))).toBe(false);
    expect(canRefund(order("shipped", "paid"))).toBe(false);
    expect(canRefund(order("refunded", "refunded"))).toBe(false);
  });
});
