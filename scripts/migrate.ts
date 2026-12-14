import { messages } from "../src/lib/i18n";
import { config } from "dotenv";
import { Pool, type PoolClient } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { connectionOptions, migrationUrl } from "../src/lib/db/config";
import { publicMigrations, publicMigrationsEnabled } from "./public-migrations";

config({ path: ".env.local", quiet: true });
config({ quiet: true });
let pool: Pool | undefined;
let client: PoolClient | undefined;
try {
  pool = new Pool({ ...connectionOptions(migrationUrl()), max: 1 });
  if (publicMigrationsEnabled) {
    client = await pool.connect();
    await client.query(
      "SELECT pg_advisory_lock(hashtext('finance-for-you:migrate'), 0)",
    );
  }
  const db = drizzle(client ?? pool);
  await migrate(db, { migrationsFolder: "drizzle" });
  if (publicMigrationsEnabled) await migrate(db, publicMigrations);
  console.log(messages.databaseMigrationsAreComplete);
} catch {
  console.error(messages.databaseMigrationFailedCheckDatabase);
  process.exitCode = 1;
} finally {
  client?.release(true);
  await pool?.end();
}
