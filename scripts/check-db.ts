import { config } from "dotenv";
import { Pool } from "pg";
import { TLSSocket } from "node:tls";
import { connectionOptions, parseDatabaseUrl } from "../src/lib/db/config";
import { readMigrationFiles } from "drizzle-orm/migrator";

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
    const { rows: migrations } = await client.query<{ hash: string }>(
      "SELECT hash FROM drizzle.__drizzle_migrations ORDER BY id",
    );
    const expected = readMigrationFiles({ migrationsFolder: "drizzle" });
    if (
      migrations.length !== expected.length ||
      expected.some(
        (migration, index) => migration.hash !== migrations[index].hash,
      )
    )
      throw new Error();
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
      `Koneksi ${target.neon ? "Neon" : "PostgreSQL"} ${target.pooled ? "pooled" : "direct"} berhasil; database cocok, ${migrations.length} migrasi cocok, tabel dan pengaturan siap${target.neon ? "; TLS terverifikasi" : ""}.`,
    );
  } finally {
    client.release();
  }
} catch {
  console.error(
    "Pemeriksaan database gagal. Periksa URL, TLS, akses jaringan, serta jalankan npm run db:migrate; kredensial tidak ditampilkan.",
  );
  process.exitCode = 1;
} finally {
  await pool?.end();
}
