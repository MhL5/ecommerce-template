import { db } from "@/prisma/db";
import { afterAll, beforeEach, vi } from "vitest";

import { cookieJar } from "./cookies";

// No Next.js request or cache outside the server: caching is a no-op and
// cookies live in an in-memory jar.
vi.mock("next/cache", () => ({
  cacheLife: () => {},
  cacheTag: () => {},
  revalidateTag: () => {},
}));
vi.mock("next/headers", async () => {
  const { cookieStore } = await import("./cookies");
  return { cookies: async () => cookieStore };
});

/** Every app table; `_prisma_migrations` is kept so the schema stays applied. */
async function appTables() {
  const rows = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  return rows.map((row) => `"public"."${row.tablename}"`);
}

let tables: string[] | undefined;

// Each test starts from empty tables.
beforeEach(async () => {
  tables ??= await appTables();
  if (tables.length > 0)
    await db.$executeRawUnsafe(
      `TRUNCATE TABLE ${tables.join(", ")} RESTART IDENTITY CASCADE`,
    );
  cookieJar.clear();
});

afterAll(async () => {
  await db.$disconnect();
});
