import type { Discount } from "@/features/cart/utils/totals";

/** A promo code as the admin manages it (mirrors the `discount` table). */
type DiscountCode = Discount & {
  id: string;
  /** `YYYY-MM-DD`; the code works from the start of this day (UTC). */
  startsAt: string | null;
  /** `YYYY-MM-DD`; the code works until the end of this day (UTC). */
  endsAt: string | null;
  /** Total redemptions allowed across all customers. */
  usageLimit: number | null;
  /** Redemptions allowed per Customer or Guest; cancelled orders don't count. */
  usageLimitPerCustomer: number | null;
  /** Redemptions so far (orders that used it and weren't cancelled). */
  usedCount: number;
  isActive: boolean;
  createdAt: string;
};

/** What the admin form saves. */
type DiscountCodeInput = Omit<DiscountCode, "id" | "createdAt" | "usedCount">;

type DiscountKind = Discount["kind"];

/** Where a code stands right now, for the admin table. */
type DiscountStatus =
  "active" | "scheduled" | "expired" | "used-up" | "disabled";

export type { DiscountCode, DiscountCodeInput, DiscountKind, DiscountStatus };
