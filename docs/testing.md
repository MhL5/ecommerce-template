# Testing

## Unit tests

```bash
pnpm test        # watch mode; `pnpm test --run` runs once
```

Plain functions and components (`*.test.ts(x)`), in jsdom. They never touch a database, so they stay fast and run anywhere.

## Integration tests

```bash
pnpm test:integration
```

`*.integration.test.ts` files run against a real Postgres (`vitest.integration.config.mts`). They call server code (`placeOrder`, oRPC procedures through `call`) the way the app does.

### Database

The suite needs `TEST_DATABASE_URL`, read from the environment or `.env`. Before the run it applies any pending migrations to it (`prisma migrate deploy`), and before each test it **empties every table**. So it refuses to run unless:

- the host is `localhost` or `127.0.0.1` (never the shared dev database), and
- it differs from `NEXT_DATABASE_URL` (your seeded dev data is kept).

The easiest local Postgres is a throwaway `prisma dev` server:

```bash
pnpm exec prisma dev -n shop-test --detach
# prints postgres://postgres:postgres@localhost:<port>/template1?sslmode=disable
```

Put that URL in `.env`:

```bash
TEST_DATABASE_URL="postgres://postgres:postgres@localhost:<port>/template1?sslmode=disable"
```

Use an empty database: if its schema has drifted from the migrations (say you edited one), `migrate deploy` fails; remove the server and start a fresh one. Stop and remove it with `pnpm exec prisma dev stop shop-test` and `pnpm exec prisma dev rm shop-test`. Any other local Postgres 15+ works too.

### Writing one

- Name the file `*.integration.test.ts`, next to the code it tests.
- Build data with the factories in `src/test/integration/factories.ts` (`createProduct`, `createUser`, `createDiscount`, `createShippingMethod`, `addToCart`, `placeOrderInput`). Each test starts from empty tables, so create what it needs.
- `src/test/integration/setup.ts` replaces `next/cache` with no-ops and `next/headers` cookies with an in-memory jar (`src/test/integration/cookies.ts`); `addToCart({ guest: true }, …)` sets the Guest's `cart_token` there.
- Procedures read the Better Auth session; mock `@/lib/auth` in the test file to sign someone in (see `src/features/checkout/api/validate-discount.integration.test.ts`).
- Files run one at a time because they share the database.
