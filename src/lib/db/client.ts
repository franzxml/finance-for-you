import "server-only";
import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";
import { connectionOptions } from "./config";

const state = globalThis as unknown as { moraPool?: Pool };
export function getDb() {
  if (!process.env.DATABASE_URL)
    throw new Error(
      "DATABASE_URL belum diatur. Isi .env.local dengan koneksi Neon lalu jalankan npm run db:migrate.",
    );
  if (!state.moraPool) {
    state.moraPool = new Pool({
      ...connectionOptions(process.env.DATABASE_URL),
      ...(process.env.VERCEL === "1" ? { idleTimeoutMillis: 5000 } : {}),
    });
    if (process.env.VERCEL === "1") attachDatabasePool(state.moraPool);
    state.moraPool.on("error", () => {
      console.error(
        "Koneksi database idle terputus; koneksi baru akan digunakan untuk permintaan berikutnya.",
      );
    });
  }
  return drizzle(state.moraPool, { schema });
}
