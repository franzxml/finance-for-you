import { config } from "dotenv";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { connectionOptions, migrationUrl } from "../src/lib/db/config";

config({ path: ".env.local", quiet: true });
config({ quiet: true });
let pool: Pool | undefined;
try {
  pool = new Pool({ ...connectionOptions(migrationUrl()), max: 1 });
  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  console.log("Migrasi database selesai.");
} catch {
  console.error(
    "Migrasi gagal. Periksa akses database dan migrasi; kredensial tidak ditampilkan.",
  );
  process.exitCode = 1;
} finally {
  await pool?.end();
}
