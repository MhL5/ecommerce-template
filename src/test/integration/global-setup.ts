import { execSync } from "node:child_process";

import { testDatabaseUrl } from "./database-url";

/**
 * Runs once before the suite: checks `TEST_DATABASE_URL` is a safe, local
 * database and applies any pending migrations to it, so tests run against the
 * real schema. The Prisma CLI reads `NEXT_DATABASE_URL` (prisma.config.ts), so
 * it is pointed at the test URL. Tables are emptied before each test
 * (setup.ts).
 */
export default function setup() {
  let url: string;
  try {
    url = testDatabaseUrl();
  } catch (error) {
    // Printed here too: Vitest can lose a global-setup error's message.
    console.error(`
${(error as Error).message}
`);
    throw error;
  }
  execSync("pnpm exec prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, NEXT_DATABASE_URL: url },
  });
}
