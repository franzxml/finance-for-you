import { messages } from "../i18n";
import "server-only";
import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";
import { connectionOptions } from "./config";

const state = globalThis as unknown as { moraPool?: Pool };
export function getDb() {
  if (!process.env.DATABASE_URL)
    throw new Error(messages.databaseUrlIsMissingSet);
  if (!state.moraPool) {
    state.moraPool = new Pool({
      ...connectionOptions(process.env.DATABASE_URL),
      ...(process.env.VERCEL === "1" ? { idleTimeoutMillis: 5000 } : {}),
    });
    if (process.env.VERCEL === "1") attachDatabasePool(state.moraPool);
    state.moraPool.on("error", () => {
      console.error(messages.anIdleDatabaseConnectionWas);
    });
  }
  return drizzle(state.moraPool, { schema });
}
