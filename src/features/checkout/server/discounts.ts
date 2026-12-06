import type { DiscountCode } from "@/features/checkout/types";
import { db } from "@/prisma/db";
import type { Discount as DiscountRow } from "@/prisma/generated/client";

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

export { findDiscountCode, toDiscountCode };
