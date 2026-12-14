import { formatMessage, messages } from "../i18n";
import { z } from "zod";
import type { PoolConfig } from "pg";

type Environment = Record<string, string | undefined>;

export function parseDatabaseUrl(value: unknown, label = "DATABASE_URL") {
  const input = z.string().trim().min(1).safeParse(value);
  if (!input.success)
    throw new Error(
      formatMessage(messages.missingDatabaseSetting, { label: label }),
    );
  let url: URL;
  try {
    url = new URL(input.data);
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      !url.pathname.slice(1)
    )
      throw new Error();
    decodeURIComponent(url.pathname.slice(1));
    if (
      [...url.searchParams.keys()].some(
        (key) => url.searchParams.getAll(key).length > 1,
      )
    )
      throw new Error();
  } catch {
    throw new Error(
      formatMessage(messages.invalidDatabaseUrl, { label: label }),
    );
  }
  const host = url.searchParams.get("host") ?? url.hostname;
  const neon =
    /(?:^|\.)neon\.tech$/i.test(host) ||
    /(?:^|\.)neon\.tech$/i.test(url.hostname);
  if (neon && url.searchParams.get("sslmode") !== "verify-full")
    throw new Error(formatMessage(messages.requiredNeonTls, { label: label }));
  return {
    connectionString: input.data,
    database: decodeURIComponent(url.pathname.slice(1)),
    host: host.toLowerCase().replace(/-pooler\./i, "."),
    port: url.searchParams.get("port") || url.port || "5432",
    pooled: /-pooler\./i.test(host),
    neon,
  };
}

export function connectionOptions(
  value: unknown,
  label = "DATABASE_URL",
): PoolConfig {
  const { connectionString } = parseDatabaseUrl(value, label);
  return {
    connectionString,
    max: 5,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000,
    enableChannelBinding: true,
  };
}

export function migrationUrl(env: Environment = process.env) {
  const explicit = env.DATABASE_URL_UNPOOLED?.trim();
  const parsed = parseDatabaseUrl(
    explicit || env.DATABASE_URL,
    explicit ? "DATABASE_URL_UNPOOLED" : "DATABASE_URL",
  );
  if (parsed.pooled)
    throw new Error(messages.migrationsRequireDatabaseUrlUnpooled);
  if (explicit && env.DATABASE_URL) {
    const runtime = parseDatabaseUrl(env.DATABASE_URL);
    if (
      parsed.database !== runtime.database ||
      parsed.host !== runtime.host ||
      parsed.port !== runtime.port
    )
      throw new Error(messages.databaseUrlUnpooledMustPoint);
  }
  return parsed.connectionString;
}

export function testDatabaseName(value: unknown, operationalUrl?: string) {
  const test = parseDatabaseUrl(value, "TEST_DATABASE_URL");
  if (
    !/^finance_for_you_test_[a-z0-9_]+$/.test(test.database) ||
    (operationalUrl &&
      test.database === parseDatabaseUrl(operationalUrl).database)
  )
    throw new Error(messages.testsRefusedUseAFinance);
  return test.database;
}

export async function assertTestDatabase(
  client: { query: (sql: string) => Promise<{ rows: { database: string }[] }> },
  expected: string,
) {
  const result = await client.query("SELECT current_database() AS database");
  if (
    !/^finance_for_you_test_[a-z0-9_]+$/.test(expected) ||
    result.rows[0]?.database !== expected
  )
    throw new Error(messages.testsRefusedTheConnectedDatabase);
}
