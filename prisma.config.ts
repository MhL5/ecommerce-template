import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  // Every .prisma file in the folder is part of one schema, split by domain.
  schema: "src/prisma/schema",
  migrations: {
    path: "src/prisma/migrations",
  },
  datasource: {
    // Read lazily so `prisma generate` works without a database URL.
    url: process.env["NEXT_DATABASE_URL"] ?? "",
  },
});
