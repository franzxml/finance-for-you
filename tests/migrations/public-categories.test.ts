import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { publicMigrationsEnabled } from "../../scripts/public-migrations";
import { resetFinance } from "../../src/features/finance/service";
import {
  assertTestDatabase,
  connectionOptions,
  testDatabaseName,
} from "../../src/lib/db/config";
import * as schema from "../../src/lib/db/schema";

vi.mock("server-only", () => ({}));

const run = promisify(execFile);
const freshUrl = process.env.TEST_MIGRATION_FRESH_URL;
const upgradeUrl = process.env.TEST_MIGRATION_UPGRADE_URL;
const source = process.cwd();

function runDatabaseCommand(
  script: "migrate" | "check-db",
  url: string,
  cwd = source,
) {
  return run(
    resolve(source, "node_modules/.bin/tsx"),
    [resolve(source, `scripts/${script}.ts`)],
    {
      cwd,
      env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url },
    },
  );
}

async function checkEmptyDatabase(pool: Pool, name: string) {
  await assertTestDatabase(pool, name);
  const result = await pool.query<{ categories: string | null }>(
    "SELECT to_regclass('public.categories') AS categories",
  );
  expect(result.rows[0].categories).toBeNull();
}

describe.skipIf(!publicMigrationsEnabled || (!freshUrl && !upgradeUrl))(
  "English category migration",
  () => {
    it("installs, upgrades and preserves independent migration histories", async () => {
      if (!freshUrl || !upgradeUrl)
        throw new Error("Set both migration test URLs.");
      const freshName = testDatabaseName(freshUrl, process.env.DATABASE_URL);
      const upgradeName = testDatabaseName(
        upgradeUrl,
        process.env.DATABASE_URL,
      );
      expect(freshName).not.toBe(upgradeName);
      const fresh = new Pool(connectionOptions(freshUrl));
      const upgrade = new Pool(connectionOptions(upgradeUrl));
      const next = await mkdtemp(join(tmpdir(), "finance-for-you-next-"));
      try {
        await Promise.all([
          checkEmptyDatabase(fresh, freshName),
          checkEmptyDatabase(upgrade, upgradeName),
        ]);
        await runDatabaseCommand("migrate", freshUrl);
        const { rows: seeded } = await fresh.query<{
          kind: string;
          name: string;
        }>(
          "SELECT kind, name FROM categories WHERE builtin ORDER BY kind::text, name",
        );
        expect(seeded.map(({ kind, name }) => `${kind}:${name}`)).toEqual([
          "expense:Bills",
          "expense:Education",
          "expense:Entertainment",
          "expense:Food",
          "expense:Health",
          "expense:Other",
          "expense:Shopping",
          "expense:Transport",
          "income:Gifts",
          "income:Investments",
          "income:Other",
          "income:Salary",
        ]);
        expect(
          (await runDatabaseCommand("check-db", freshUrl)).stdout,
        ).toContain("6 migrations");

        await migrate(drizzle(upgrade), { migrationsFolder: "drizzle" });
        await upgrade.query(
          "UPDATE settings SET timezone = 'UTC' WHERE id = 1",
        );
        await upgrade.query(
          "UPDATE categories SET name = 'My pay', version = 3 WHERE name = 'Gaji'",
        );
        const {
          rows: [food],
        } = await upgrade.query<{ id: string; archived_at: Date }>(
          `UPDATE categories SET archived_at = '2020-01-05', color = 'green', icon = 'food', version = 4
           WHERE name = 'Makanan' RETURNING id, archived_at`,
        );
        await upgrade.query(
          "INSERT INTO categories (kind, name) VALUES ('expense','food'), ('expense','FOOD (Default)'), ('income','Food')",
        );
        await upgrade.query(
          "INSERT INTO wallets (name, kind, opening_balance, opened_at) VALUES ('First','cash',10000,'2020-01-01'), ('Second','bank',0,'2020-01-01')",
        );
        await upgrade.query(
          `INSERT INTO transactions (kind, source_id, destination_id, category_id, fee_category_id, amount, fee_amount, occurred_at)
           SELECT 'expense'::transaction_kind, source.id, NULL, $1::uuid, NULL, 100, 0, '2020-01-02'::timestamptz FROM wallets source WHERE source.name = 'First'
           UNION ALL
           SELECT 'transfer'::transaction_kind, source.id, target.id, NULL, $1::uuid, 200, 25, '2020-01-03'::timestamptz
           FROM wallets source CROSS JOIN wallets target WHERE source.name = 'First' AND target.name = 'Second'`,
          [food.id],
        );
        await Promise.all([
          runDatabaseCommand("migrate", upgradeUrl),
          runDatabaseCommand("migrate", upgradeUrl),
        ]);
        expect(
          (await runDatabaseCommand("check-db", upgradeUrl)).stdout,
        ).toContain("6 migrations");
        expect(
          (
            await upgrade.query(
              "SELECT name, version, archived_at, color, icon FROM categories WHERE id = $1",
              [food.id],
            )
          ).rows,
        ).toEqual([
          {
            name: "Food (Default 2)",
            version: 5,
            archived_at: food.archived_at,
            color: "green",
            icon: "food",
          },
        ]);
        expect(
          (
            await upgrade.query(
              "SELECT kind, name, version FROM categories WHERE NOT builtin OR name = 'My pay' ORDER BY name COLLATE \"C\"",
            )
          ).rows,
        ).toEqual([
          { kind: "expense", name: "FOOD (Default)", version: 1 },
          { kind: "income", name: "Food", version: 1 },
          { kind: "income", name: "My pay", version: 3 },
          { kind: "expense", name: "food", version: 1 },
        ]);
        expect(
          (
            await upgrade.query(
              "SELECT category_id, fee_category_id, amount, fee_amount FROM transactions ORDER BY occurred_at",
            )
          ).rows,
        ).toEqual([
          {
            category_id: food.id,
            fee_category_id: null,
            amount: "100",
            fee_amount: "0",
          },
          {
            category_id: null,
            fee_category_id: food.id,
            amount: "200",
            fee_amount: "25",
          },
        ]);

        const nextDrizzle = join(next, "drizzle");
        await cp("drizzle", nextDrizzle, { recursive: true });
        const journalPath = join(nextDrizzle, "meta/_journal.json");
        const journal = JSON.parse(await readFile(journalPath, "utf8")) as {
          entries: Array<{
            idx: number;
            version: string;
            when: number;
            tag: string;
            breakpoints: boolean;
          }>;
        };
        const latest = journal.entries.at(-1)!;
        const tag = "test_shared_migration";
        journal.entries.push({
          ...latest,
          idx: latest.idx + 1,
          when: latest.when + 1,
          tag,
        });
        await writeFile(journalPath, JSON.stringify(journal));
        await writeFile(
          join(nextDrizzle, tag + ".sql"),
          "CREATE TABLE test_shared_migration_probe (id integer);",
        );
        await runDatabaseCommand("migrate", upgradeUrl, next);
        expect(
          (await runDatabaseCommand("check-db", upgradeUrl, next)).stdout,
        ).toContain("7 migrations");
        expect(
          (
            await upgrade.query(
              "SELECT to_regclass('public.test_shared_migration_probe') AS probe",
            )
          ).rows[0].probe,
        ).not.toBeNull();
        expect(
          (
            await upgrade.query(
              "SELECT version FROM categories WHERE id = $1",
              [food.id],
            )
          ).rows[0].version,
        ).toBe(5);

        await resetFinance(drizzle(upgrade, { schema }), {
          confirmation: "RESET",
        });
        await runDatabaseCommand("migrate", upgradeUrl, next);
        expect(
          (await upgrade.query("SELECT id FROM categories")).rowCount,
        ).toBe(0);
        expect(
          (await upgrade.query("SELECT timezone FROM settings")).rows[0]
            .timezone,
        ).toBe("UTC");
      } finally {
        await Promise.all([
          fresh.end(),
          upgrade.end(),
          rm(next, { recursive: true, force: true }),
        ]);
      }
    }, 60_000);
  },
);
