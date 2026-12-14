import { formatMessage, messages } from "../src/lib/i18n";
import { config } from "dotenv";
import { Pool, type PoolClient } from "pg";
import { TLSSocket } from "node:tls";
import { connectionOptions, parseDatabaseUrl } from "../src/lib/db/config";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { publicMigrations, publicMigrationsEnabled } from "./public-migrations";

async function checkMigrations(
  client: PoolClient,
  config: { migrationsFolder: string; migrationsTable: string },
) {
  const { rows } = await client.query<{ hash: string }>(
    `SELECT hash FROM drizzle.${config.migrationsTable} ORDER BY id`,
  );
  const expected = readMigrationFiles(config);
  if (
    rows.length !== expected.length ||
    expected.some((migration, index) => migration.hash !== rows[index].hash)
  ) {
    throw new Error();
  }
  return rows.length;
}

config({ path: ".env.local", quiet: true });
config({ quiet: true });
let pool: Pool | undefined;
try {
  const target = parseDatabaseUrl(process.env.DATABASE_URL);
  pool = new Pool({ ...connectionOptions(target.connectionString), max: 1 });
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const {
      rows: [identity],
    } = await client.query<{ database: string }>(
      "SELECT current_database() AS database",
    );
    if (identity.database !== target.database) throw new Error();
    const stream = client.connection.stream;
    if (target.neon && (!(stream instanceof TLSSocket) || !stream.authorized))
      throw new Error();
    let migrations = await checkMigrations(client, {
      migrationsFolder: "drizzle",
      migrationsTable: "__drizzle_migrations",
    });
    if (publicMigrationsEnabled)
      migrations += await checkMigrations(client, publicMigrations);
    await client.query("SELECT id FROM wallets LIMIT 0");
    const {
      rows: [state],
    } = await client.query<{ settings: number }>(
      "SELECT count(*)::int AS settings FROM settings WHERE id=1",
    );
    await client.query("SELECT id FROM categories LIMIT 0");
    await client.query("SELECT id FROM transactions LIMIT 0");
    if (state.settings !== 1) throw new Error();
    await client.query("COMMIT");
    console.log(
      formatMessage(messages.databaseReady, {
        provider: target.neon ? "Neon" : "PostgreSQL",
        connection: target.pooled ? "pooled" : "direct",
        count: migrations,
        tls: target.neon ? messages.tlsVerified : "",
      }),
    );
  } finally {
    client.release();
  }
} catch {
  console.error(messages.databaseCheckFailedCheckThe);
  process.exitCode = 1;
} finally {
  await pool?.end();
}
