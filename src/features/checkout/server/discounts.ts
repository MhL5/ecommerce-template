import type { DiscountCode } from "@/features/checkout/types";
import {
  type DiscountLookup,
  lookupDiscount,
} from "@/features/checkout/utils/discounts";
import { db } from "@/prisma/db";
import type {
  Discount as DiscountRow,
  Prisma,
} from "@/prisma/generated/client";

/** `YYYY-MM-DD` for a stored day boundary. */
const toDay = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null;

function toDiscountCode(row: DiscountRow): DiscountCode {
  const code: DiscountCode = {
    id: row.id,
    code: row.code,
    kind: row.kind === "free_shipping" ? "free-shipping" : row.kind,
    value: row.value,
    description: row.description,
    startsAt: toDay(row.startsAt),
    endsAt: toDay(row.endsAt),
    usageLimit: row.usageLimit,
    usageLimitPerCustomer: row.usageLimitPerCustomer,
    usedCount: row.usedCount,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
  };
  if (row.minSubtotal !== null) code.minSubtotal = row.minSubtotal;
  return code;
}

/** A code by its text, case-insensitively. */
async function findDiscountCode(raw: string) {
  const code = raw.trim().toUpperCase();
  if (!code) return undefined;
  const row = await db.discount.findUnique({ where: { code } });
  return row ? toDiscountCode(row) : undefined;
}

/**
 * Who is redeeming a code: a signed-in Customer by their account, or a Guest
 * by the contact on their Order (`email` today).
 */
type Redeemer = { userId: string | null; email: string | null };

/**
 * The past redemptions that belong to `redeemer`, or `null` when a Guest
 * hasn't said who they are yet. The one place that decides "same customer":
 * switch Guests to their mobile number here.
 */
function redemptionsBy(
  redeemer: Redeemer,
): Prisma.DiscountRedemptionWhereInput | null {
  if (redeemer.userId) return { userId: redeemer.userId };
  const email = redeemer.email?.trim();
  if (email) return { email: { equals: email, mode: "insensitive" } };
  return null;
}

/**
 * How often `redeemer` has used the discount. Cancelling an Order deletes its
 * redemption, so cancelled Orders don't count (same as `usedCount`).
 */
async function countRedemptions(
  discountId: string,
  redeemer: Redeemer,
  client: Prisma.TransactionClient = db,
) {
  const where = redemptionsBy(redeemer);
  if (!where) return 0;
  return client.discountRedemption.count({ where: { discountId, ...where } });
}

const PER_CUSTOMER_LIMIT_ERROR = "You’ve already used that code";

/** `lookupDiscount` plus the per-customer limit, which needs the database. */
async function checkDiscount(
  rawCode: string,
  subtotal: number,
  code: DiscountCode | undefined,
  redeemer: Redeemer,
): Promise<DiscountLookup> {
  const lookup = lookupDiscount(rawCode, subtotal, code);
  if (!lookup.ok || !code || code.usageLimitPerCustomer === null) return lookup;
  const uses = await countRedemptions(code.id, redeemer);
  if (uses >= code.usageLimitPerCustomer)
    return { ok: false, error: PER_CUSTOMER_LIMIT_ERROR };
  return lookup;
}

export {
  checkDiscount,
  countRedemptions,
  findDiscountCode,
  PER_CUSTOMER_LIMIT_ERROR,
  toDiscountCode,
  type Redeemer,
};
