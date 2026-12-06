# Progress: mock data → Postgres + Better Auth + oRPC

Goal: the shop and admin read and write through the backend (oRPC procedures
over Prisma/Postgres, Better Auth for accounts) instead of the static mock data
and `localStorage` stores.

Done when:

- [x] Backend APIs are written (oRPC routers for every domain)
- [x] The app uses the backend APIs instead of mock data
- [x] Mock data is removed (`src/features/*/api/data`, `*-store.ts`, `createLocalStore`)

## Architecture

```
Browser ──TanStack Query──▶ /rpc (RPCHandler) ─┐
                                               ├─▶ oRPC router ─▶ Prisma ─▶ Postgres
Server Components ──"use cache" queries ───────┘        │
                                                        └─▶ Better Auth session (auth middleware)
/api (OpenAPIHandler, Scalar reference at /api)
/api/auth/* (Better Auth)
```

- **Procedures** live next to their feature: `src/features/<feature>/api/router.ts`,
  merged in `src/lib/orpc/router.ts`. Shared builders (`publicProcedure`,
  `authedProcedure`, `adminProcedure`) are in `src/lib/orpc/base.ts`.
- **DTOs**: the UI keeps its existing types (`Product`, `Order`, `CartItem`, …).
  Server-side mappers (`src/features/<feature>/server/*.ts`) turn Prisma rows
  into those shapes, so components barely change.
- **Public catalogue reads** (home, listing, product page, sitemap) are server
  functions with `"use cache"` + `cacheTag("catalog")`
  (`src/features/products/server/queries.ts`). The `catalog.*` procedures call
  the same functions; admin product edits, reviews and checkout call
  `revalidateTag("catalog", { expire: 0 })`.
- **Personal data** (cart, wishlist, orders, addresses, own review) is fetched
  on the client with `orpc.*.queryOptions()` and changed with mutations that
  invalidate the matching query keys.
- **Auth**: Better Auth email + password. `useSession()` wraps
  `authClient.useSession()`; roles are Better Auth admin-plugin roles
  (`admin` / `user`, shown as `admin` / `customer` in the UI).
- **Cart**: one `cart` row per signed-in user, or per guest via an httpOnly
  `cart_token` cookie. The guest cart is merged into the user's cart the first
  time the signed-in user reads their cart.
- **Checkout**: one transaction re-prices the cart from the DB, validates the
  discount code (dates, limits, minimum subtotal), checks and decrements stock,
  writes order + items + status event + mock payment (brand/last4 only) +
  discount redemption, then empties the cart.
- **Seed**: `pnpm db:seed` (`src/prisma/seed/`) writes the demo catalogue,
  users (with Better Auth credential accounts), reviews, discounts, shipping
  methods and order history. The data that used to be mock data now lives only
  in `src/prisma/seed/data/` and is never imported by the app.

## Checklist

### Backend
- [x] oRPC base: context with Better Auth session, `authed` / `admin` middleware
- [x] Fix `orpc.ts` SSR detection (`import.meta.env` is Vite-only) and load `orpc.server.ts` server-side only
- [x] `catalog`: categories, brands, price bounds, query (filters/sort/pagination/facets), bySlug, featured, new arrivals, deals, related
- [x] `cart`: get, add, setQuantity, remove, clear (guest cookie + merge on sign-in)
- [x] `wishlist`: list, ids, toggle, clear
- [x] `checkout`: shipping methods, validate discount code, place order
- [x] `orders`: mine, byId, cancel
- [x] `addresses`: list, save, delete, setDefault
- [x] `reviews`: forProduct, mine (for product), submit
- [x] `account`: profile update via Better Auth (`updateUser`, `changePassword`)
- [x] `admin.products`: list, create, update (incl. per-variant stock), delete
- [x] `admin.orders`: list, setStatus (restock on cancel)
- [x] `admin.customers`: list (accounts + guests with order stats)
- [x] `admin.reviews`: list, setStatus, delete (recompute product rating)
- [x] `admin.discounts`: list, save, setActive, delete
- [x] Seed script for Prisma 7 + Better Auth passwords

### Frontend
- [x] Auth: login / register / logout / profile / change password via Better Auth
- [x] Home, listing, product page, sitemap from the DB
- [x] Cart (sheet, page, quick add, add to cart form)
- [x] Wishlist
- [x] Checkout + success page
- [x] Account: overview, orders (cancel), addresses
- [x] Reviews: prompt + write dialog
- [x] Admin: dashboard, products, orders, customers, reviews, discounts

### Cleanup
- [x] Delete `src/features/*/api/data/*`, every `*-store.ts`, `createLocalStore`
      (`use-hydrated` stays: the variant picker still needs it)
- [x] README: replace "mock data" sections
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`
- [x] Smoke test: API flows with curl (guest cart → discount → order; sign-in as
      customer and admin; role checks), home page rendered from the DB in the
      browser. Clicking through the UI by hand is still to do (see below).

## Decisions

- Wishlist needs an account (the `wishlist_item` table is keyed by user). Signed-out
  visitors who press the heart are sent to sign in.
- Order statuses in the UI stay `processing → shipped → delivered` / `cancelled`;
  new orders start as `processing` with a `paid` mock payment. The DB's `pending`
  and `refunded` are not produced by the app.
- "Reset catalog" / "Reset discount codes" buttons are gone: they only undid
  `localStorage` overrides. Re-run `pnpm db:seed --reset` instead.
- Deleting a product in the admin archives it (`status = archived`): it leaves
  the shop, carts and wishlists, while old orders keep their snapshot.
- Product ratings: the seeded `rating_average` / `review_count` stand for more
  reviews than exist as rows, so publishing / unpublishing a review adjusts
  them incrementally instead of recomputing from rows.
- Checkout never sends the card number or CVC to the server; the browser
  validates the test card and sends only brand + last four.
- Discount codes are no longer listed on the checkout page (they were visible
  to everyone in the mock); `checkout.validateDiscount` checks one code at a
  time and is rate limited.
- Guest orders show up in "My orders" only when the account's email is
  verified (the seeded demo account is), so nobody can claim someone else's
  guest orders by registering with their email.
- Catalogue listing filters and facets run in memory over the cached product
  list. Fine for a few hundred products; move them into SQL if the catalogue
  grows a lot.

## Log

- 2026-11-05: surveyed codebase, wrote this plan.
- 2026-11-05: moved the mock data into `src/prisma/seed/data` and ported the
  old seed to Prisma 7 with Better Auth password hashes; seeded the dev DB.
- 2026-11-05: wrote the oRPC routers (catalog, cart, wishlist, checkout,
  orders, addresses, reviews, admin) and the client hooks; rewired every
  page; deleted the stores. `pnpm typecheck`, `eslint src`, `pnpm test` and
  `pnpm build` pass.
- 2026-11-05: expired guest carts are deleted when a new guest cart is
  created; `useUserOrders(enabled)` can be switched off while signed out.

## Still to do by hand

- Click through in a visible browser: add to cart (guest), sign in and check
  the cart merges, checkout with `4242 4242 4242 4242`, cancel an order,
  write a review, then moderate it, edit a product and a discount in /admin.
- The smoke test left one guest order (`NS-XGLL3B`, 2 × Pulse Smartwatch, stock
  taken) in the dev DB. `pnpm db:seed --reset` wipes it along with everything else.
