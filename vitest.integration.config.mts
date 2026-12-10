import "dotenv/config";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Integration tests (`*.integration.test.ts`) against a real, local Postgres
 * from `TEST_DATABASE_URL`. See docs/testing.md. `pnpm test` stays DB-free.
 */
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // Server code imports `server-only`, which only Next.js resolves.
    alias: {
      "server-only": fileURLToPath(
        new URL("src/test/integration/server-only.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.integration.test.ts"],
    globalSetup: ["src/test/integration/global-setup.ts"],
    setupFiles: ["src/test/integration/setup.ts"],
    // One database, wiped before each test: run files one at a time.
    fileParallelism: false,
    // The app's Prisma client reads NEXT_DATABASE_URL. global-setup.ts
    // refuses to run unless this is a local, separate database.
    env: {
      NEXT_DATABASE_URL: process.env["TEST_DATABASE_URL"] ?? "",
      // For the /api/cron/* route tests.
      CRON_SECRET: "integration-test-cron-secret",
    },
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
