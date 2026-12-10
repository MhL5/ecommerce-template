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
| `/products`                   | Search, filters (category, brand, price, rating, stock, sale, filterable attributes), sort and pagination, all kept in the URL. The heading follows the selected category, search or deals                                                                          |
| `/products/[slug]`            | Gallery, price and stock, option picker for products with variants (the choice is kept in `?variant=`), add to cart, save to wishlist, description / specs / reviews tabs (signed-in shoppers can write a review, published after admin approval), related products |
| `/wishlist`                   | Saved products (needs an account)                                                                                                                                                                                                                                   |
| `/cart`                       | Line items, quantity changes, totals, free-shipping progress. There's also a mini cart in the header, and every product card has a quick-add button                                                                                                                 |
| `/checkout`                   | Contact, address (signed-in shoppers can pick a saved address or save a new one), delivery, discount code and test-card payment, validated with zod                                                                                                                 |
| `/checkout/success?order=…`   | Order confirmation                                                                                                                                                                                                                                                  |
| `/login`, `/register`         | Sign-in and sign-up by mobile number with a Verification Code (new numbers become Customers), or mobile number + optional password; password reset by Verification Code                                                                                             |
| `/account`, `/account/orders` | Profile (edit name and optional email, set or change the optional password), stats and order history with a status timeline; processing orders can be cancelled                                                                                                     |
| `/account/addresses`          | Address book: add, edit, delete, pick the default used at checkout                                                                                                                                                                                                  |

### Admin panel (`/admin`, admin account only)

| Route               | What it does                                                                                                                                                                  |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/admin`            | Dashboard: revenue / orders / average order / customers with change vs the previous 30 days, a 30-day revenue chart, orders by status, recent orders, low stock, best sellers |
| `/admin/products`   | Add, edit, delete (archive) and feature products in a side-sheet form, including their attribute values                                                                       |
| `/admin/attributes` | Shop-wide attributes (text, number with unit, yes/no, choose one or several from a list); filterable ones become listing filters                                              |
| `/admin/orders`     | Filter by status, search, open an order and move it Processing → Shipped → Delivered (or cancel it)                                                                           |
| `/admin/customers`  | Accounts and guest shoppers with order count, total spent and last order                                                                                                      |
| `/admin/reviews`    | Moderation queue: publish, reject or delete reviews written by shoppers                                                                                                       |
| `/admin/discounts`  | Create, edit, switch off and delete promo codes, with start/end dates, a minimum subtotal and a usage limit; usage is counted from redemptions                                |

Admin changes show up in the shop straight away (the cached catalogue is revalidated): new products get their own pages, edits change prices and stock, and deleted products disappear from listings, carts and wishlists.

### Demo accounts and codes

| Role     | Mobile number | Password    |
| -------- | ------------- | ----------- |
| Customer | `09121111111` | `demo1234`  |
| Admin    | `09120000000` | `admin1234` |

They're created by `pnpm db:seed`. In development the fake SMS provider makes every Verification Code `11111` (`SMS_FAKE_CODE`), so you can sign in as them, or as any seeded shopper or new number, with that code; the login page's demo buttons do it in one click. The passwords work everywhere, including a production build, where the demo buttons are hidden and codes are random (read them from the server log). At checkout, use the test card `4242 4242 4242 4242` with any future expiry and any CVC (the "Use test card" button fills it in). Discount codes (the admin can change these under Discounts):

| Code        | Effect                                              |
| ----------- | --------------------------------------------------- |
| `WELCOME10` | 10% off                                             |
| `FREESHIP`  | Free shipping on any delivery speed                 |
| `SAVE500`   | 500,000 Toman off orders of 3,000,000 Toman or more |

## How it's put together

- **Feature folders**: `src/features/<feature>/{api,components,hooks,types,utils}` for `products`, `cart`, `checkout`, `orders`, `auth`, `account`, `addresses`, `reviews`, `wishlist`, `admin`, `home` and `layout`. Route files in `src/app` stay thin, and the shared shadcn components live in `src/components/ui`. Shop pages sit in the `src/app/(shop)` route group (header and footer); the admin has its own sidebar layout in `src/app/admin`.
- **API**: oRPC procedures live next to their feature in `src/features/<feature>/api/router.ts` and are merged in `src/lib/orpc/router.ts`. The browser calls them over `/rpc` through TanStack Query (`orpc.*.queryOptions()` / `mutationOptions()` in each feature's `hooks/`); the same procedures are served as REST under `/api` with an OpenAPI reference at `/api`. `publicProcedure`, `authedProcedure` and `adminProcedure` in `src/lib/orpc/base.ts` read the Better Auth session.
- **Server code**: database access and mapping to the UI's types sit in `src/features/<feature>/server/`. Public catalogue reads (`products/server/queries.ts`) use `"use cache"` with the `catalog` tag; product edits, review moderation and stock changes call `revalidateCatalog()`. Server components call those queries directly; everything personal (cart, wishlist, orders, addresses) is fetched on the client.
- **Auth**: Better Auth at `/api/auth/*` with the `phoneNumber` plugin (accounts are identified by mobile number; ADR 0002) and the admin plugin for roles. Email/password sign-in is off; email is an optional profile field, and accounts without one store a placeholder `<mobile>@mobile.invalid` that is never shown or emailed (`src/features/auth/utils/identity.ts`). `src/features/auth/server/mobile-identity-plugin.ts` normalises mobile numbers and applies the Verification Code rate limits before any code is sent. `useSession()` and `useAuthActions()` in `src/features/auth/hooks` wrap its client.
- **Cart**: stored in the database, per user or per guest (httpOnly `cart_token` cookie). A guest cart is merged into the account's cart after sign-in.
- **Checkout**: `checkout.placeOrder` re-prices the cart from the database, validates the discount code, takes stock and writes the order, items, status event, mock payment and redemption in one transaction. Card details never leave the browser; only the brand and last four digits are sent.
- **Product images**: seeded products hotlink photography from [Pexels](https://www.pexels.com/license/), mapped per slug in `src/prisma/seed/data/product-images.ts`; category tiles do the same in `categories.ts`. Admins upload their own (see [Product image uploads](#product-image-uploads)). A product without images shows `public/placeholder.svg`.
- **Variants**: a few products (Classic Organic Cotton Tee, Merino Crew Sweater, Trail Running Shoes) come in options such as Color and Size, like the `product_variant` table. Each variant has its own stock and SKU; `product.stock` is their sum. Cart lines and order items keep the variant, and the admin edits stock per variant. Other products have no options.

## Database

The schema is Prisma 7, split by domain across `src/prisma/schema/*.prisma` (Postgres 15+; start with `base.prisma`, whose header lists the files and conventions), and `docs/adr/0001-product-variants-and-attributes.md` explains the product model. `prisma.config.ts` points the CLI at it, and `src/prisma/db.ts` exports the typed client (`db.product`, …) over the `pg` driver adapter. Better Auth uses the same client through its Prisma adapter. Set `NEXT_DATABASE_URL` in `.env`, then:

```bash
pnpm db:deploy
pnpm db:seed
```

`pnpm db:seed` (`src/prisma/seed/`) turns the demo data in `src/prisma/seed/data/` into rows: categories, brands, the 36 products with their variants, images and spec attributes, reviews, discount codes, shipping methods, users and the ~40 seeded orders (with items, payments and status history). Ids are deterministic, so seeding again gives the same ids. It refuses to run if the database already has products; `pnpm db:seed --reset` truncates every table first. Every seeded user has a mobile number. The two demo accounts get Better Auth credential accounts with hashed passwords; the background shoppers have no password.

The client is generated into `src/prisma/generated/` (git-ignored; `pnpm install` and `pnpm build` regenerate it, or run `pnpm db:generate`). After editing the schema, run `pnpm db:migrate --name <slug>` to write a migration under `src/prisma/migrations/` and apply it to your dev database, or `pnpm db:push` to sync a throwaway database without a migration. Check constraints and the expression index on `product_attribute_value` can't be written in Prisma's schema language, so they live only in migration SQL; each is noted on its model.

`progress.md` records the migration from mock data to the backend: decisions, checklist and log.

## Product image uploads

In the admin product form (Images section) an Admin uploads, reorders and deletes a Product's images, sets alt text and picks the cover (the first image, shown on cards and first in the gallery). The browser uploads each file straight to an S3-compatible bucket: `admin.products.images.presign` returns a presigned `PUT` URL for a server-made key (`products/<productId>/<uuid>.<ext>`, or `products/new/…` while the product is being created), signed for one JPEG, PNG, WebP or AVIF file of up to 5 MB, and `admin.products.images.add` records it. Deleting an image deletes its row, then tries to delete the object (a failure is logged; the object is left behind). `src/lib/s3-client.ts` holds the S3 client.

| Variable                      | What it does                                                                                         |
| ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| `NEXT_AWS_ENDPOINT_URL_S3`    | S3 endpoint, e.g. `https://s3.eu-central-1.amazonaws.com` or another S3-compatible service           |
| `NEXT_AWS_REGION`             | Bucket region                                                                                        |
| `NEXT_AWS_ACCESS_KEY_ID`      | Access key with `s3:PutObject` and `s3:DeleteObject` on the bucket                                   |
| `NEXT_AWS_SECRET_ACCESS_KEY`  | Its secret                                                                                           |
| `NEXT_AWS_BUCKET`             | Bucket the images go to                                                                              |
| `NEXT_PUBLIC_IMAGES_BASE_URL` | Public URL that serves the bucket's objects, no trailing slash (e.g. `<endpoint>/<bucket>` or a CDN) |

Both are optional: until they are set, the admin can't upload images (the rest of the shop works). The bucket must allow public reads of the objects (or sit behind a CDN that serves them) and a CORS rule that lets the shop's origin `PUT` with a `Content-Type` header. `next.config.ts` adds `NEXT_PUBLIC_IMAGES_BASE_URL` to `images.remotePatterns`, so changing it needs a rebuild.

## SMS

`src/lib/sms` (server only) sends Verification Codes and order notices through an `SmsProvider` chosen by env vars in `.env` (validated in `src/env/serverEnv.ts`):

| Variable                               | Default | What it does                                                                                                   |
| -------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------- |
| `SMS_PROVIDER`                         | `fake`  | `fake` writes every message to the server console; `kavenegar` sends real SMS                                  |
| `SMS_FAKE_CODE`                        | `11111` | With the fake provider outside production, every Verification Code is this. In production the codes are random |
| `SMS_ALLOW_FAKE_IN_PRODUCTION`         | `false` | In production the fake provider throws unless this is `true`; it then logs masked lines (no code)              |
| `KAVENEGAR_API_KEY`                    |         | Kavenegar API key. Required with `SMS_PROVIDER=kavenegar`                                                      |
| `KAVENEGAR_TEMPLATE_VERIFICATION_CODE` |         | Verify Lookup template for Verification Codes (`%token` = the code)                                            |
| `KAVENEGAR_TEMPLATE_ORDER_CONFIRMED`   |         | Template for order confirmation (`%token` = order number)                                                      |
| `KAVENEGAR_TEMPLATE_ORDER_SHIPPED`     |         | Template for shipped orders (`%token` = order number, `%token2` = Tracking Code)                               |

Create the templates in the Kavenegar panel; `getSmsProvider()` throws on first use if any `KAVENEGAR_*` var is missing. Verification Code requests are limited to 1 per mobile number per 2 minutes, 5 per mobile number per hour and 10 per IP per hour (`assertCanRequestVerificationCode`, counted in the `sms_code_request` table so the limits hold across server instances). Sign-in, sign-up and password reset check them before sending a code and tell the shopper how long to wait.

## Payments

`src/lib/payments` (server only) takes payments through a `PaymentProvider` chosen by env vars (validated in `src/env/serverEnv.ts`). Placing an order creates it as Pending Payment with a pending Payment row and sends the buyer to the gateway; the gateway sends them back to `/api/payments/callback`, which verifies the payment server-side and moves the Order to Processing.

| Variable                           | Default | What it does                                                                                                        |
| ---------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------- |
| `PAYMENT_PROVIDER`                 | `fake`  | `fake` sends the buyer to an in-app test gateway (`/checkout/fake-gateway`, Pay / Fail buttons); `zarinpal` is real |
| `ZARINPAL_MERCHANT_ID`             |         | Zarinpal merchant id. Required with `PAYMENT_PROVIDER=zarinpal`                                                     |
| `PAYMENT_ALLOW_FAKE_IN_PRODUCTION` | `false` | `true` lets a production build use the fake gateway (demo stores only)                                              |
| `ZARINPAL_SANDBOX`                 | `false` | `true` uses `sandbox.zarinpal.com` (no real money)                                                                  |

Amounts are integer Toman everywhere; the Zarinpal adapter converts to Rial (×10). The fake gateway page returns 404 unless `PAYMENT_PROVIDER=fake`. In production (`NODE_ENV=production`) the fake gateway is refused: checkout fails with a clear error unless you set `PAYMENT_PROVIDER=zarinpal`, or `PAYMENT_ALLOW_FAKE_IN_PRODUCTION=true` for a demo store where nobody pays for real.
