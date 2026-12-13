import "server-only";
import { and, asc, desc, eq, gte, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../../lib/db/client";
import {
  categories,
  settings,
  transactions,
  wallets,
} from "../../lib/db/schema";
import { periodRange } from "../../lib/dates";
import type { Snapshot, TrendPoint } from "./types";

export type SearchParams = Record<string, string | string[] | undefined>;
const filters = z.object({
  period: z.enum(["day", "week", "month", "year", "custom"]).default("month"),
  anchor: z.string().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  wallet: z.uuid().optional(),
  category: z.uuid().optional(),
  kind: z.enum(["income", "expense", "transfer"]).optional(),
  q: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
});
export async function readSnapshot(params: SearchParams): Promise<Snapshot> {
  const scalar = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      Array.isArray(value) ? value[0] : value || undefined,
    ]),
  );
  const parsed = filters.safeParse(scalar);
  if (!parsed.success)
    throw new Error(
      "Filter tidak valid. Hapus filter pada alamat halaman lalu coba kembali.",
    );
  const f = parsed.data;
  return getDb().transaction(
    async (db) => {
      const [config] = await db
        .select()
        .from(settings)
        .where(eq(settings.id, 1));
      if (!config)
        throw new Error(
          "Database belum disiapkan. Jalankan npm run db:migrate.",
        );
      const range = periodRange(
        f.period,
        f.anchor,
        f.start,
        f.end,
        config.timezone,
      );
      const walletRows = await db
        .select({
          id: wallets.id,
          name: wallets.name,
          kind: wallets.kind,
          note: wallets.note,
          openingBalance: wallets.openingBalance,
          targetBalance: wallets.targetBalance,
          icon: wallets.icon,
          color: wallets.color,
          hasLogo: sql<boolean>`${wallets.logoWebp} IS NOT NULL`,
          createdAt: wallets.createdAt,
          openedAt: wallets.openedAt,
          archivedAt: wallets.archivedAt,
          version: wallets.version,
          balance: sql<string>`(${wallets.openingBalance} + COALESCE((
        SELECT SUM(CASE WHEN destination_id = "wallets"."id" THEN amount ELSE -amount - fee_amount END)
        FROM transactions WHERE deleted_at IS NULL AND (source_id = "wallets"."id" OR destination_id = "wallets"."id")
      ), 0))::text`,
        })
        .from(wallets)
        .orderBy(asc(wallets.createdAt));
      const categoryRows = await db
        .select()
        .from(categories)
        .orderBy(asc(categories.kind), asc(categories.name));
      const pattern = f.q ? `%${f.q.replace(/[\\%_]/g, "\\$&")}%` : undefined;
      const condition = and(
        isNull(transactions.deletedAt),
        gte(transactions.occurredAt, range.from),
        lt(transactions.occurredAt, range.to),
        f.wallet
          ? or(
              eq(transactions.sourceId, f.wallet),
              eq(transactions.destinationId, f.wallet),
            )
          : undefined,
        f.category
          ? or(
              eq(transactions.categoryId, f.category),
              eq(transactions.feeCategoryId, f.category),
            )
          : undefined,
        f.kind ? eq(transactions.kind, f.kind) : undefined,
        pattern
          ? sql`(${transactions.note} ILIKE ${pattern} OR EXISTS (SELECT 1 FROM categories c WHERE (c.id = ${transactions.categoryId} OR c.id = ${transactions.feeCategoryId}) AND c.name ILIKE ${pattern}) OR EXISTS (SELECT 1 FROM wallets w WHERE (w.id = ${transactions.sourceId} OR w.id = ${transactions.destinationId}) AND w.name ILIKE ${pattern}))`
          : undefined,
      );
      const [totals] = await db
        .select({
          income: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.kind} = 'income' THEN ${transactions.amount} ELSE 0 END), 0)::text`,
          expense: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.kind} = 'expense' THEN ${transactions.amount} WHEN ${transactions.kind} = 'transfer' THEN ${transactions.feeAmount} ELSE 0 END), 0)::text`,
          count: sql<number>`count(*)::integer`,
        })
        .from(transactions)
        .where(condition);
      const page = Math.min(f.page, Math.max(1, Math.ceil(totals.count / 25)));
      const entries = await db
        .select()
        .from(transactions)
        .where(condition)
        .orderBy(desc(transactions.occurredAt), desc(transactions.sequence))
        .limit(25)
        .offset((page - 1) * 25);
      const bucket =
        sql<string>`to_char(date_trunc(${range.bucket}, ${transactions.occurredAt} AT TIME ZONE ${config.timezone}), 'YYYY-MM-DD HH24:MI')`.as(
          "bucket",
        );
      const trendRows = await db
        .select({
          bucket,
          income: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.kind} = 'income' THEN ${transactions.amount} ELSE 0 END), 0)::text`,
          expense: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.kind} = 'expense' THEN ${transactions.amount} WHEN ${transactions.kind} = 'transfer' THEN ${transactions.feeAmount} ELSE 0 END), 0)::text`,
        })
        .from(transactions)
        .where(condition)
        .groupBy(sql`"bucket"`)
        .orderBy(sql`"bucket"`);
      const spending = await db
        .select({
          name: categories.name,
          amount: sql<string>`SUM(CASE WHEN ${transactions.kind} = 'transfer' THEN ${transactions.feeAmount} ELSE ${transactions.amount} END)::text`,
        })
        .from(transactions)
        .innerJoin(
          categories,
          sql`${categories.id} = CASE WHEN ${transactions.kind} = 'transfer' THEN ${transactions.feeCategoryId} ELSE ${transactions.categoryId} END`,
        )
        .where(
          and(
            condition,
            or(
              eq(transactions.kind, "expense"),
              sql`${transactions.feeAmount} > 0`,
            ),
          ),
        )
        .groupBy(categories.id, categories.name)
        .orderBy(
          sql`SUM(CASE WHEN ${transactions.kind} = 'transfer' THEN ${transactions.feeAmount} ELSE ${transactions.amount} END) DESC`,
        );
      const points = new Map(trendRows.map((row) => [row.bucket, row]));
      const trend: TrendPoint[] = [];
      const cursor = new Date(range.start + "T00:00:00Z");
      const end = new Date(range.end + "T23:59:59Z");
      if (range.bucket === "month") cursor.setUTCDate(1);
      while (cursor <= end) {
        const day = cursor.toISOString().slice(0, 10);
        const hour = String(cursor.getUTCHours()).padStart(2, "0");
        const key = day + (range.bucket === "hour" ? ` ${hour}:00` : " 00:00");
        const point = points.get(key);
        const label =
          range.bucket === "hour"
            ? `${hour}:00`
            : new Intl.DateTimeFormat("id-ID", {
                timeZone: "UTC",
                ...(range.bucket === "month"
                  ? { month: "short", year: "2-digit" }
                  : { day: "numeric", month: "short" }),
              }).format(cursor);
        trend.push({
          label,
          income: point?.income ?? "0",
          expense: point?.expense ?? "0",
        });
        if (range.bucket === "hour")
          cursor.setUTCHours(cursor.getUTCHours() + 1);
        else if (range.bucket === "month")
          cursor.setUTCMonth(cursor.getUTCMonth() + 1);
        else cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
      return {
        timezone: config.timezone,
        wallets: walletRows.map((w) => ({
          ...w,
          createdAt: w.createdAt.toISOString(),
          openedAt: w.openedAt.toISOString(),
          archivedAt: w.archivedAt?.toISOString() ?? null,
        })),
        categories: categoryRows.map((c) => ({
          id: c.id,
          name: c.name,
          kind: c.kind,
          builtin: c.builtin,
          icon: c.icon,
          color: c.color,
          version: c.version,
          archivedAt: c.archivedAt?.toISOString() ?? null,
        })),
        transactions: entries.map((t) => ({
          id: t.id,
          kind: t.kind,
          amount: t.amount,
          feeAmount: t.feeAmount,
          feeCategoryId: t.feeCategoryId,
          sourceId: t.sourceId,
          destinationId: t.destinationId,
          categoryId: t.categoryId,
          occurredAt: t.occurredAt.toISOString(),
          note: t.note,
          version: t.version,
        })),
        totalBalance: walletRows
          .reduce((sum, w) => sum + BigInt(w.balance), 0n)
          .toString(),
        income: totals.income,
        expense: totals.expense,
        net: (BigInt(totals.income) - BigInt(totals.expense)).toString(),
        count: totals.count,
        page,
        trend,
        spending,
        range: { start: range.start, end: range.end, anchor: range.anchor },
        period: f.period,
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}

export async function readWalletLogo(id: string, version: number) {
  const [wallet] = await getDb()
    .select({ logoWebp: wallets.logoWebp })
    .from(wallets)
    .where(and(eq(wallets.id, id), eq(wallets.version, version)));
  return wallet?.logoWebp ?? null;
}

export async function readFinanceExport() {
  return getDb().transaction(
    async (db) => {
      const [config] = await db
        .select()
        .from(settings)
        .where(eq(settings.id, 1));
      if (!config) throw new Error("Pengaturan database belum tersedia.");
      const walletRows = await db
        .select()
        .from(wallets)
        .orderBy(asc(wallets.createdAt), asc(wallets.id));
      const categoryRows = await db
        .select()
        .from(categories)
        .orderBy(asc(categories.kind), asc(categories.name));
      const entries = await db
        .select({
          id: transactions.id,
          sequence: sql<string>`${transactions.sequence}::text`,
          kind: transactions.kind,
          amount: transactions.amount,
          feeAmount: transactions.feeAmount,
          feeCategoryId: transactions.feeCategoryId,
          sourceId: transactions.sourceId,
          destinationId: transactions.destinationId,
          categoryId: transactions.categoryId,
          occurredAt: transactions.occurredAt,
          note: transactions.note,
          createdAt: transactions.createdAt,
          updatedAt: transactions.updatedAt,
        })
        .from(transactions)
        .where(isNull(transactions.deletedAt))
        .orderBy(asc(transactions.occurredAt), asc(transactions.sequence));
      return {
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        timezone: config.timezone,
        wallets: walletRows,
        categories: categoryRows,
        transactions: entries,
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
