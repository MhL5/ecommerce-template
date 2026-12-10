import { accountRouter } from "@/features/account/api/router";
import { addressesRouter } from "@/features/addresses/api/router";
import { adminRouter } from "@/features/admin/api/router";
import { cartRouter } from "@/features/cart/api/router";
import { checkoutRouter } from "@/features/checkout/api/router";
import { ordersRouter } from "@/features/orders/api/router";
import { catalogRouter } from "@/features/products/api/router";
import { reviewsRouter } from "@/features/reviews/api/router";
import { wishlistRouter } from "@/features/wishlist/api/router";

import { base } from "./base";

/**
 * Every procedure, grouped by feature. Each feature's procedures live in
 * `src/features/<feature>/api/router.ts`.
 */
export const router = base.router({
  catalog: catalogRouter,
  cart: cartRouter,
  wishlist: wishlistRouter,
  checkout: checkoutRouter,
  orders: ordersRouter,
  account: accountRouter,
  addresses: addressesRouter,
  reviews: reviewsRouter,
  admin: adminRouter,
});
