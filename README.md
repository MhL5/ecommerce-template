# Ecommerce template

A demo storefront ("Northstar") with an admin panel, built with Next.js 16 (App Router, Cache Components) and shadcn/ui (Base UI). Data lives in Postgres (Prisma 7), accounts in Better Auth, and the UI talks to an oRPC API. Payments are simulated: only a test card's brand and last four digits are recorded.

## Run it

```bash
pnpm install
pnpm db:deploy   # apply migrations (needs NEXT_DATABASE_URL in .env)
pnpm db:seed     # demo catalogue, accounts and order history
pnpm dev
```

Then open http://localhost:3000. Use `pnpm build` for a production build, `pnpm lint` to lint, `pnpm test` for unit tests and `pnpm test:integration` for database tests (see [docs/testing.md](docs/testing.md)). The repo requires pnpm, so `npm run …` is rejected by `devEngines`.

## What's in it

### Shop

| Route                         | What it does                                                                                                                                                                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                           | Hero, value props, categories, featured products, sale banner, new arrivals                                                                                                                                                                                         |
| `/products`                   | Search, filters (category, brand, price, rating, stock, sale), sort and pagination, all kept in the URL. The heading follows the selected category, search or deals                                                                                                 |
| `/products/[slug]`            | Gallery, price and stock, option picker for products with variants (the choice is kept in `?variant=`), add to cart, save to wishlist, description / specs / reviews tabs (signed-in shoppers can write a review, published after admin approval), related products |
| `/wishlist`                   | Saved products (needs an account)                                                                                                                                                                                                                                   |
| `/cart`                       | Line items, quantity changes, totals, free-shipping progress. There's also a mini cart in the header, and every product card has a quick-add button                                                                                                                 |
| `/checkout`                   | Contact, address (signed-in shoppers can pick a saved address or save a new one), delivery, discount code and test-card payment, validated with zod                                                                                                                 |
| `/checkout/success?order=…`   | Order confirmation                                                                                                                                                                                                                                                  |
| `/login`, `/register`         | Better Auth email + password                                                                                                                                                                                                                                        |
| `/account`, `/account/orders` | Profile (edit name, change password), stats and order history with a status timeline; processing orders can be cancelled                                                                                                                                            |
| `/account/addresses`          | Address book: add, edit, delete, pick the default used at checkout                                                                                                                                                                                                  |

### Admin panel (`/admin`, admin account only)

| Route              | What it does                                                                                                                                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/admin`           | Dashboard: revenue / orders / average order / customers with change vs the previous 30 days, a 30-day revenue chart, orders by status, recent orders, low stock, best sellers |
| `/admin/products`  | Add, edit, delete (archive) and feature products in a side-sheet form                                                                                                         |
| `/admin/orders`    | Filter by status, search, open an order and move it Processing → Shipped → Delivered (or cancel it)                                                                           |
| `/admin/customers` | Accounts and guest shoppers with order count, total spent and last order                                                                                                      |
| `/admin/reviews`   | Moderation queue: publish, reject or delete reviews written by shoppers                                                                                                       |
| `/admin/discounts` | Create, edit, switch off and delete promo codes, with start/end dates, a minimum subtotal and a usage limit; usage is counted from redemptions                                |

Admin changes show up in the shop straight away (the cached catalogue is revalidated): new products get their own pages, edits change prices and stock, and deleted products disappear from listings, carts and wishlists.

### Demo accounts and codes

| Role     | Email                  | Password    |
| -------- | ---------------------- | ----------- |
| Customer | `demo@northstar.test`  | `demo1234`  |
| Admin    | `admin@northstar.test` | `admin1234` |

They're created by `pnpm db:seed`, and the login page has buttons that fill them in. At checkout, use the test card `4242 4242 4242 4242` with any future expiry and any CVC (the "Use test card" button fills it in). Discount codes (the admin can change these under Discounts):

| Code        | Effect                                              |
| ----------- | --------------------------------------------------- |
| `WELCOME10` | 10% off                                             |
| `FREESHIP`  | Free shipping on any delivery speed                 |
| `SAVE500`   | 500,000 Toman off orders of 3,000,000 Toman or more |

## How it's put together

- **Feature folders**: `src/features/<feature>/{api,components,hooks,types,utils}` for `products`, `cart`, `checkout`, `orders`, `auth`, `account`, `addresses`, `reviews`, `wishlist`, `admin`, `home` and `layout`. Route files in `src/app` stay thin, and the shared shadcn components live in `src/components/ui`. Shop pages sit in the `src/app/(shop)` route group (header and footer); the admin has its own sidebar layout in `src/app/admin`.
- **API**: oRPC procedures live next to their feature in `src/features/<feature>/api/router.ts` and are merged in `src/lib/orpc/router.ts`. The browser calls them over `/rpc` through TanStack Query (`orpc.*.queryOptions()` / `mutationOptions()` in each feature's `hooks/`); the same procedures are served as REST under `/api` with an OpenAPI reference at `/api`. `publicProcedure`, `authedProcedure` and `adminProcedure` in `src/lib/orpc/base.ts` read the Better Auth session.
- **Server code**: database access and mapping to the UI's types sit in `src/features/<feature>/server/`. Public catalogue reads (`products/server/queries.ts`) use `"use cache"` with the `catalog` tag; product edits, review moderation and stock changes call `revalidateCatalog()`. Server components call those queries directly; everything personal (cart, wishlist, orders, addresses) is fetched on the client.
- **Auth**: Better Auth (email + password, admin plugin for roles) at `/api/auth/*`; `useSession()` and `useAuthActions()` in `src/features/auth/hooks` wrap its client.
- **Cart**: stored in the database, per user or per guest (httpOnly `cart_token` cookie). A guest cart is merged into the account's cart after sign-in.
- **Checkout**: `checkout.placeOrder` re-prices the cart from the database, validates the discount code, takes stock and writes the order, items, status event, mock payment and redemption in one transaction. Card details never leave the browser; only the brand and last four digits are sent.
- **Product images**: real photography hotlinked from [Pexels](https://www.pexels.com/license/) and mapped per slug in `src/features/products/api/data/product-images.ts`; category tiles do the same in `categories.ts`. `next.config.ts` allows the Pexels host in `images.remotePatterns`.
- **Variants**: a few products (Classic Organic Cotton Tee, Merino Crew Sweater, Trail Running Shoes) come in options such as Color and Size, like the `product_variant` table. Each variant has its own stock and SKU; `product.stock` is their sum. Cart lines and order items keep the variant, and the admin edits stock per variant. Other products have no options.

## Database

The schema is Prisma 7, split by domain across `src/prisma/schema/*.prisma` (Postgres 15+; start with `base.prisma`, whose header lists the files and conventions), and `docs/adr/0001-product-variants-and-attributes.md` explains the product model. `prisma.config.ts` points the CLI at it, and `src/prisma/db.ts` exports the typed client (`db.product`, …) over the `pg` driver adapter. Better Auth uses the same client through its Prisma adapter. Set `NEXT_DATABASE_URL` in `.env`, then:

```bash
pnpm db:deploy
pnpm db:seed
```

`pnpm db:seed` (`src/prisma/seed/`) turns the demo data in `src/prisma/seed/data/` into rows: categories, brands, the 36 products with their variants, images and spec attributes, reviews, discount codes, shipping methods, users and the ~40 seeded orders (with items, payments and status history). Ids are deterministic, so seeding again gives the same ids. It refuses to run if the database already has products; `pnpm db:seed --reset` truncates every table first. The two demo accounts get Better Auth credential accounts with hashed passwords; the background shoppers have no password.

The client is generated into `src/prisma/generated/` (git-ignored; `pnpm install` and `pnpm build` regenerate it, or run `pnpm db:generate`). After editing the schema, run `pnpm db:migrate --name <slug>` to write a migration under `src/prisma/migrations/` and apply it to your dev database, or `pnpm db:push` to sync a throwaway database without a migration. Check constraints and the expression index on `product_attribute_value` can't be written in Prisma's schema language, so they live only in migration SQL; each is noted on its model.

`progress.md` records the migration from mock data to the backend: decisions, checklist and log.

## SMS

`src/lib/sms` (server only) sends Verification Codes and order notices through an `SmsProvider` chosen by env vars in `.env` (validated in `src/env/serverEnv.ts`):

| Variable                               | Default | What it does                                                                                                   |
| -------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------- |
| `SMS_PROVIDER`                         | `fake`  | `fake` writes every message to the server console; `kavenegar` sends real SMS                                  |
| `SMS_FAKE_CODE`                        | `11111` | With the fake provider outside production, every Verification Code is this. In production the codes are random |
| `KAVENEGAR_API_KEY`                    |         | Kavenegar API key. Required with `SMS_PROVIDER=kavenegar`                                                      |
| `KAVENEGAR_TEMPLATE_VERIFICATION_CODE` |         | Verify Lookup template for Verification Codes (`%token` = the code)                                            |
| `KAVENEGAR_TEMPLATE_ORDER_CONFIRMED`   |         | Template for order confirmation (`%token` = order number)                                                      |
| `KAVENEGAR_TEMPLATE_ORDER_SHIPPED`     |         | Template for shipped orders (`%token` = order number, `%token2` = Tracking Code)                               |

Create the templates in the Kavenegar panel; `getSmsProvider()` throws on first use if any `KAVENEGAR_*` var is missing. Verification Code requests are limited to 1 per mobile number per 2 minutes, 5 per mobile number per hour and 10 per IP per hour (`assertCanRequestVerificationCode`, counted in the `sms_code_request` table so the limits hold across server instances).

## Payments

`src/lib/payments` (server only) takes payments through a `PaymentProvider` chosen by env vars (validated in `src/env/serverEnv.ts`). Placing an order creates it as Pending Payment with a pending Payment row and sends the buyer to the gateway; the gateway sends them back to `/api/payments/callback`, which verifies the payment server-side and moves the Order to Processing.

| Variable                           | Default | What it does                                                                                                        |
| ---------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------- |
| `PAYMENT_PROVIDER`                 | `fake`  | `fake` sends the buyer to an in-app test gateway (`/checkout/fake-gateway`, Pay / Fail buttons); `zarinpal` is real |
| `ZARINPAL_MERCHANT_ID`             |         | Zarinpal merchant id. Required with `PAYMENT_PROVIDER=zarinpal`                                                     |
| `PAYMENT_ALLOW_FAKE_IN_PRODUCTION` | `false` | `true` lets a production build use the fake gateway (demo stores only)                                              |
| `ZARINPAL_SANDBOX`                 | `false` | `true` uses `sandbox.zarinpal.com` (no real money)                                                                  |

Amounts are integer Toman everywhere; the Zarinpal adapter converts to Rial (×10). The fake gateway page returns 404 unless `PAYMENT_PROVIDER=fake`. In production (`NODE_ENV=production`) the fake gateway is refused: checkout fails with a clear error unless you set `PAYMENT_PROVIDER=zarinpal`, or `PAYMENT_ALLOW_FAKE_IN_PRODUCTION=true` for a demo store where nobody pays for real.

### Unpaid orders

A Pending Payment order holds its stock for 30 minutes (`PENDING_PAYMENT_TTL_MINUTES` in `src/features/orders/utils/payment-deadline.ts`). Until then the buyer can press **Pay now** on their order (or on the payment-failed page) to start a new payment attempt. The order is Cancelled, and its stock and discount redemption returned, when:

- the gateway says the payment failed (right away, in the callback);
- 30 minutes pass without a verified payment (`expirePendingOrders`, see below);
- the gateway calls back after the 30 minutes. The payment is then **not verified**: Zarinpal returns an unverified payment to the payer by itself, and the buyer sees the payment-failed page saying the order expired.

`expirePendingOrders` runs at the start of every checkout, so abandoned stock frees up even without a scheduler, and from a cron route. Set `CRON_SECRET` and call it every 5 minutes:

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://your-shop.example/api/cron/expire-orders
# {"cancelled":0}
```

Any scheduler works (cron-job.org, a GitHub Actions `schedule`, a server crontab). On Vercel, add a `vercel.json` with `{"crons":[{"path":"/api/cron/expire-orders","schedule":"*/5 * * * *"}]}`: Vercel sends `CRON_SECRET` as the bearer token itself (Hobby plans only allow daily crons, so use an external scheduler there). Without `CRON_SECRET` the route answers 401 to everyone. The sweep locks each order row, so overlapping runs and a payment being verified at the same moment are safe.

| Variable      | Default | What it does                                                                    |
| ------------- | ------- | ------------------------------------------------------------------------------- |
| `CRON_SECRET` |         | Bearer token for `/api/cron/expire-orders` (at least 16 characters). Unset: off |
