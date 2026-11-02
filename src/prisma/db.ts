import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "./generated/client";

const createClient = () =>
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env["NEXT_DATABASE_URL"] }),
  });

// Reuse one client across dev hot reloads instead of opening a new pool each time.
const globalForDb = globalThis as unknown as { db?: PrismaClient };

/** Process-wide client. Scripts call `db.$disconnect()` when done; servers never do. */
const db = globalForDb.db ?? createClient();

if (process.env.NODE_ENV !== "production") globalForDb.db = db;

export { db };
