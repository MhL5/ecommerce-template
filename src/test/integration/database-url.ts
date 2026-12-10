const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/**
 * `TEST_DATABASE_URL`, checked before anything touches it. The suite wipes the
 * database, so it refuses anything but a Postgres on this machine (never the
 * shared dev database) and refuses the app's own `NEXT_DATABASE_URL`.
 */
function testDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env["TEST_DATABASE_URL"];
  if (!raw)
    throw new Error(
      "Set TEST_DATABASE_URL to a local Postgres, e.g. from `pnpm exec prisma dev` (see docs/testing.md).",
    );

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("TEST_DATABASE_URL is not a valid URL.");
  }
  if (!url.protocol.startsWith("postgres"))
    throw new Error("TEST_DATABASE_URL must be a postgres:// URL.");
  if (!LOCAL_HOSTS.has(url.hostname))
    throw new Error(
      `TEST_DATABASE_URL must point at localhost or 127.0.0.1, not ${url.hostname}: the integration tests wipe the database.`,
    );
  if (raw === env["NEXT_DATABASE_URL"])
    throw new Error(
      "TEST_DATABASE_URL is the same as NEXT_DATABASE_URL; use a separate database so the tests don't wipe your dev data.",
    );
  return raw;
}

export { testDatabaseUrl };
