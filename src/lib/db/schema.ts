import { sql } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  uuid,
  text,
  numeric,
  timestamp,
  integer,
  boolean,
  check,
  index,
  uniqueIndex,
  bigint,
} from "drizzle-orm/pg-core";
import type {
  FinanceColor,
  FinanceIcon,
} from "../../features/finance/appearance";
import { walletLogoBase64Limit } from "../../features/finance/wallet-logo";

export const transactionKind = pgEnum("transaction_kind", [
  "income",
  "expense",
  "transfer",
]);
export const categoryKind = pgEnum("category_kind", ["income", "expense"]);
export const walletKind = pgEnum("wallet_kind", [
  "cash",
  "bank",
  "ewallet",
  "savings",
  "other",
]);
const times = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
};

export const settings = pgTable(
  "settings",
  {
    id: integer("id").primaryKey().default(1),
    timezone: text("timezone").notNull().default("Asia/Jakarta"),
  },
  (t) => [check("settings_singleton", sql`${t.id} = 1`)],
);

export const wallets = pgTable(
  "wallets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    kind: walletKind("kind").notNull(),
    note: text("note").notNull().default(""),
    openingBalance: numeric("opening_balance", { precision: 20, scale: 0 })
      .notNull()
      .default("0"),
    targetBalance: numeric("target_balance", { precision: 20, scale: 0 }),
    icon: text("icon").$type<FinanceIcon>(),
    color: text("color").$type<FinanceColor>(),
    logoWebp: text("logo_webp"),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    version: integer("version").notNull().default(1),
    ...times,
  },
  (t) => [
    check("wallet_opening_nonnegative", sql`${t.openingBalance} >= 0`),
    check("wallet_target_positive", sql`${t.targetBalance} > 0`),
    check("wallet_name_length", sql`length(trim(${t.name})) BETWEEN 1 AND 80`),
    check(
      "wallet_logo_size",
      sql`octet_length(${t.logoWebp}) BETWEEN 1 AND ${sql.raw(String(walletLogoBase64Limit))}`,
    ),
    uniqueIndex("wallet_name_unique").on(sql`lower(${t.name})`),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    kind: categoryKind("kind").notNull(),
    icon: text("icon").$type<FinanceIcon>(),
    color: text("color").$type<FinanceColor>(),
    builtin: boolean("builtin").notNull().default(false),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    version: integer("version").notNull().default(1),
    ...times,
  },
  (t) => [
    check(
      "category_name_length",
      sql`length(trim(${t.name})) BETWEEN 1 AND 80`,
    ),
    uniqueIndex("category_name_kind_unique").on(t.kind, sql`lower(${t.name})`),
  ],
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sequence: bigint("sequence", { mode: "bigint" })
      .generatedAlwaysAsIdentity()
      .notNull(),
    kind: transactionKind("kind").notNull(),
    amount: numeric("amount", { precision: 20, scale: 0 }).notNull(),
    feeAmount: numeric("fee_amount", { precision: 20, scale: 0 })
      .notNull()
      .default("0"),
    feeCategoryId: uuid("fee_category_id").references(() => categories.id, {
      onDelete: "restrict",
    }),
    sourceId: uuid("source_id").references(() => wallets.id, {
      onDelete: "restrict",
    }),
    destinationId: uuid("destination_id").references(() => wallets.id, {
      onDelete: "restrict",
    }),
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "restrict",
    }),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    note: text("note").notNull().default(""),
    version: integer("version").notNull().default(1),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...times,
  },
  (t) => [
    check(
      "transaction_fee_shape",
      sql`(${t.kind} = 'transfer' AND ((${t.feeAmount} = 0 AND ${t.feeCategoryId} IS NULL) OR (${t.feeAmount} > 0 AND ${t.feeCategoryId} IS NOT NULL))) OR (${t.kind} <> 'transfer' AND ${t.feeAmount} = 0 AND ${t.feeCategoryId} IS NULL)`,
    ),
    check("transaction_positive", sql`${t.amount} > 0`),
    check("transaction_note_length", sql`length(${t.note}) <= 1000`),
    check(
      "transaction_shape",
      sql`(
    (${t.kind} = 'income' AND ${t.sourceId} IS NULL AND ${t.destinationId} IS NOT NULL AND ${t.categoryId} IS NOT NULL) OR
    (${t.kind} = 'expense' AND ${t.sourceId} IS NOT NULL AND ${t.destinationId} IS NULL AND ${t.categoryId} IS NOT NULL) OR
    (${t.kind} = 'transfer' AND ${t.sourceId} IS NOT NULL AND ${t.destinationId} IS NOT NULL AND ${t.sourceId} <> ${t.destinationId} AND ${t.categoryId} IS NULL)
  )`,
    ),
    index("transaction_date_idx")
      .on(t.occurredAt, t.sequence)
      .where(sql`${t.deletedAt} IS NULL`),
    index("transaction_source_date_idx")
      .on(t.sourceId, t.occurredAt)
      .where(sql`${t.deletedAt} IS NULL`),
    index("transaction_destination_date_idx")
      .on(t.destinationId, t.occurredAt)
      .where(sql`${t.deletedAt} IS NULL`),
    index("transaction_category_date_idx")
      .on(t.categoryId, t.occurredAt)
      .where(sql`${t.deletedAt} IS NULL`),
    index("transaction_kind_date_idx")
      .on(t.kind, t.occurredAt)
      .where(sql`${t.deletedAt} IS NULL`),
  ],
);

export type Wallet = typeof wallets.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
