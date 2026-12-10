# Progress

The shop and admin run on oRPC procedures over Prisma/Postgres, with Better Auth
for accounts. The mock data and `localStorage` stores are gone. What is left is
what stands between this and a real, selling shop.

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
- **DTOs**: the UI keeps its own types (`Product`, `Order`, `CartItem`, …).
  Server-side mappers (`src/features/<feature>/server/*.ts`) turn Prisma rows
  into those shapes.
- **Public catalogue reads** (home, listing, product page, sitemap) are server
  functions with `"use cache"` + `cacheTag("catalog")`
  (`src/features/products/server/queries.ts`). Admin product edits, reviews and
  checkout call `revalidateTag("catalog", { expire: 0 })`.
- **Personal data** (cart, wishlist, orders, addresses, own review) is fetched
  on the client with `orpc.*.queryOptions()` and changed with mutations that
  invalidate the matching query keys.
- **Auth**: Better Auth email + password. Roles are Better Auth admin-plugin
  roles (`admin` / `user`, shown as `admin` / `customer` in the UI).
- **Cart**: one `cart` row per signed-in user, or per guest via an httpOnly
  `cart_token` cookie. The guest cart merges into the user's cart on first read
  after sign-in.
- **Checkout**: one transaction re-prices the cart from the DB, validates the
  discount code, checks and decrements stock, writes order + items + status
  event + mock payment + discount redemption, then empties the cart.
- **Seed**: `pnpm db:seed` (`src/prisma/seed/`) writes the demo catalogue,
  users, reviews, discounts, shipping methods and order history.
- **Products model**: options → variants (SKU, price, stock per variant) plus
  typed attributes. See `docs/adr/0001-product-variants-and-attributes.md`.

## Decisions

- Wishlist needs an account; signed-out visitors who press the heart are sent
  to sign in.
- New orders start as `pending` (Pending Payment) with a pending Payment row;
  the payment callback moves them to `processing` once the gateway verifies
  the payment.
- Shipping an order needs a Tracking Code (optional delivery company name),
  stored on the order and shown to the buyer. An Admin marks a paid Cancelled
  or Delivered order Refunded once the money went back outside the store
  (optional note); it never restocks and sets the payment to fully refunded.
  The allowed status changes live in one table
  (`src/features/orders/utils/status.ts`).
- Deleting a product in the admin archives it (`status = archived`): it leaves
  the shop, carts and wishlists, while old orders keep their snapshot.
- Seeded `rating_average` / `review_count` stand for more reviews than exist as
  rows, so publishing / unpublishing a review adjusts them incrementally.
- Card details are only entered on the payment gateway (Zarinpal, or the
  in-app fake gateway in development), never in the shop.
- Discount codes are checked one at a time (`checkout.validateDiscount`, rate
  limited), never listed.
- Guest orders show up in "My orders" only when the account's email is
  verified.
- Catalogue filters and facets run in memory over the cached product list.
  Fine for a few hundred products; move to SQL if the catalogue grows a lot.

## Still to do

### Blocks selling

- [x] **Real payments.** `PaymentProvider` with a fake gateway and Zarinpal
      (`src/lib/payments`, #6). Still to do: cancel + restock unpaid orders
      after a failed payment or 30 minutes (#7), and refunds.
- [x] **Admin: options and variants.** The product form edits Options and
      their values; every combination is a Variant with its own SKU, price,
      compare-at price and stock, and can be switched off. Changing Options
      keeps matching Variants and deactivates the rest (never deletes).
      Per-variant weight is not editable yet.
- [ ] **Admin: attributes.** Define attributes (type, unit, filterable,
      select options), suggest them per category (`category_attribute`), and set
      values on a product or variant (Material, Grade, …). Only
      `products/server/mappers.ts` reads them today.
- [ ] **Storefront: attributes.** Show them on the product page (specs tab) and
      add filterable ones as facets on the listing.
- [ ] **Product image upload.** New products get their category's image.
      `src/lib/s3-client.ts` exists but nothing uses it. Needs upload (presigned
      URL), multiple images, ordering, alt text, and per-variant images.
- [ ] **Transactional email.** Order confirmation, shipped, password reset,
      email verification. No email provider is wired up.

### Before launch

- [ ] Order lifecycle: payment-failure and abandoned-order handling;
      partial fulfilment. (Manual Refunded is done, #16.)
- [ ] Shipping: by method only (no zones, countries or weight-based
      rates). Prices include VAT, so there is no tax line.
- [ ] Tests for checkout (stock taking, discount limits, totals) and the
      payment flow. Only `absoluteUrl.test.ts` exists.
- [ ] Legal pages (terms, privacy, returns) and cookie consent.
- [ ] Production setup: env vars, `pnpm db:deploy` on release, backups, domain,
      monitoring.

### Manual checks

- [ ] Click through in a visible browser: add to cart (guest), sign in and
      check the cart merges, checkout with `4242 4242 4242 4242`, cancel an
      order, write a review, then moderate it, edit a product and a discount in
      /admin.
- [ ] Dev DB has one leftover smoke-test order (`NS-XGLL3B`). `pnpm db:seed --reset`
      wipes it.
