import type { ShippingMethod } from "@/features/cart/utils/totals";
import { db } from "@/prisma/db";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";

const SHIPPING_METHODS_TAG = "shipping-methods";

/** Active shipping methods in display order. Rarely change, so cached. */
async function getShippingMethods(): Promise<ShippingMethod[]> {
  "use cache";
  cacheTag(SHIPPING_METHODS_TAG);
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

/** Called after the admin changes a Shipping Method. */
function revalidateShippingMethods() {
  revalidateTag(SHIPPING_METHODS_TAG, { expire: 0 });
}

export { getShippingMethods, revalidateShippingMethods };
