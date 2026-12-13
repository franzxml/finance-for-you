import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";
import { migrationUrl } from "./src/lib/db/config";
config({ path: ".env.local", quiet: true });
config({ quiet: true });
export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  ...(process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
    ? { dbCredentials: { url: migrationUrl() } }
    : {}),
});
