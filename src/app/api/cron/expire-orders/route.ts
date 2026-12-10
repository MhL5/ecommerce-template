import { serverEnv } from "@/env/serverEnv";
import { expirePendingOrders } from "@/features/orders/server/status";
import type { NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";

/** Whether the request carries `Authorization: Bearer <CRON_SECRET>`. */
function authorized(request: NextRequest) {
  const secret = serverEnv.CRON_SECRET;
  // No secret configured: the route stays closed.
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Cancels Pending Payment orders that weren't paid in time and returns their
 * stock. Call it every few minutes from a scheduler (Vercel Cron sends GET
 * with the bearer token by itself); see README → Payments.
 */
async function expireOrders(request: NextRequest) {
  if (!authorized(request))
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { cancelled } = await expirePendingOrders();
  return Response.json({ cancelled: cancelled.length });
}

export { expireOrders as GET, expireOrders as POST };
