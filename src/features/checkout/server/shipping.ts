import type { ShippingMethod } from "@/features/cart/utils/totals";
import { db } from "@/prisma/db";
import { cacheLife, cacheTag } from "next/cache";

/** Active shipping methods in display order. Rarely change, so cached. */
async function getShippingMethods(): Promise<ShippingMethod[]> {
  "use cache";
  cacheTag("shipping-methods");
  cacheLife("hours");

  const rows = await db.shippingMethod.findMany({
    where: { isActive: true },
    orderBy: { position: "asc" },
  });
  return rows.map((row) => ({
    code: row.code,
    name: row.name,
    description: row.description ?? "",
    price: row.price,
    freeOverSubtotal: row.freeOverSubtotal,
  }));
}

export { getShippingMethods };
