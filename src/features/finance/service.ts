import "server-only";
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "../../lib/db/schema";
import {
  categoryInput,
  transactionInput,
  versionInput,
  walletEditInput,
  walletInput,
  timezoneInput,
} from "../../lib/validation";
import { z } from "zod";
import { localToDate } from "../../lib/dates";
import { walletLogoFormatError, walletLogoOutputLimit } from "./wallet-logo";

export type Database = NodePgDatabase<typeof schema>;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
const { wallets, transactions, categories, settings } = schema;
export class FinanceError extends Error {
  constructor(
    message: string,
    public field?: string,
  ) {
    super(message);
    this.name = "FinanceError";
  }
}
function conflict() {
  throw new FinanceError(
    "Data sudah berubah. Muat ulang halaman lalu coba kembali.",
  );
}
async function write<T>(
  db: Database,
  run: (tx: Tx, timezone: string) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL lock_timeout = '8s'`);
    const [config] = await tx
      .select()
      .from(settings)
      .where(eq(settings.id, 1))
      .for("update");
    if (!config)
      throw new FinanceError(
        "Database belum disiapkan. Jalankan npm run db:migrate.",
      );
    return run(tx, config.timezone);
  });
}
function pastDate(value: string, timezone: string, field: string) {
  let date: Date;
  try {
    date = localToDate(value, timezone);
  } catch (e) {
    throw new FinanceError((e as Error).message, field);
  }
  if (date.getTime() > Date.now())
    throw new FinanceError("Tanggal tidak boleh berada di masa depan.", field);
  return date;
}
async function validateHistory(tx: Tx, ids: string[]) {
  for (const id of new Set(ids)) {
    const [wallet] = await tx
      .select({ openingBalance: wallets.openingBalance, name: wallets.name })
      .from(wallets)
      .where(eq(wallets.id, id));
    if (!wallet) throw new FinanceError("Kantong tidak ditemukan.");
    const result = await tx.execute<{ negative: boolean }>(sql`
      SELECT EXISTS (
        SELECT 1 FROM (
          SELECT ${wallet.openingBalance}::numeric + SUM(
            CASE WHEN destination_id = ${id} THEN amount ELSE -amount - fee_amount END
          ) OVER (ORDER BY occurred_at, sequence ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS balance
          FROM transactions
          WHERE deleted_at IS NULL AND (source_id = ${id} OR destination_id = ${id})
        ) ledger WHERE balance < 0
      ) AS negative
    `);
    if (result.rows[0]?.negative)
      throw new FinanceError(
        `Saldo kantong “${wallet.name}” tidak mencukupi pada salah satu titik riwayat. Periksa nominal dan tanggal transaksi.`,
        "amount",
      );
  }
}

async function prepareWalletLogo(logo: File | null | undefined) {
  if (!logo) return logo;
  const bytes = Buffer.from(await logo.arrayBuffer());
  const jpeg = bytes.subarray(0, 3).toString("hex") === "ffd8ff";
  const png = bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
  const webp =
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP";
  if (!jpeg && !png && !webp)
    throw new FinanceError(walletLogoFormatError, "logo");

  const { default: sharp } = await import("sharp");
  let image: Buffer;
  try {
    image = await sharp(bytes, {
      limitInputPixels: 16_000_000,
      autoOrient: true,
    })
      .resize(192, 192, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw new FinanceError(walletLogoFormatError, "logo");
  }
  if (image.length > walletLogoOutputLimit)
    throw new FinanceError("Pilih gambar logo yang lebih sederhana.", "logo");
  return image.toString("base64");
}

export async function createWallet(db: Database, raw: unknown) {
  const { logo, ...data } = walletInput.parse(raw);
  const logoWebp = await prepareWalletLogo(logo);
  return write(db, async (tx, timezone) => {
    const [wallet] = await tx
      .insert(wallets)
      .values({
        ...data,
        logoWebp,
        openedAt: pastDate(data.openedAt, timezone, "openedAt"),
      })
      .returning();
    return wallet;
  });
}
export async function editWallet(db: Database, raw: unknown) {
  const { id, version, logo, ...data } = walletEditInput.parse(raw);
  const logoWebp = await prepareWalletLogo(logo);
  return write(db, async (tx) => {
    const result = await tx
      .update(wallets)
      .set({ ...data, logoWebp, version: version + 1, updatedAt: new Date() })
      .where(and(eq(wallets.id, id), eq(wallets.version, version)))
      .returning();
    if (!result.length) conflict();
  });
}
export async function archiveWallet(
  db: Database,
  raw: unknown,
  archived: boolean,
) {
  const { id, version } = versionInput.parse(raw);
  return write(db, async (tx) => {
    const result = await tx
      .update(wallets)
      .set({
        archivedAt: archived ? new Date() : null,
        version: version + 1,
        updatedAt: new Date(),
      })
      .where(and(eq(wallets.id, id), eq(wallets.version, version)))
      .returning();
    if (!result.length) conflict();
  });
}
export async function saveCategory(
  db: Database,
  raw: unknown,
  identity?: unknown,
) {
  const data = categoryInput.parse(raw);
  const target =
    identity !== undefined ? versionInput.parse(identity) : undefined;
  return write(db, async (tx) => {
    if (!target) return tx.insert(categories).values(data).returning();
    const [existing] = await tx
      .select()
      .from(categories)
      .where(eq(categories.id, target.id));
    if (!existing || existing.version !== target.version) conflict();
    if (existing.kind !== data.kind) {
      const [used] = await tx
        .select({ id: transactions.id })
        .from(transactions)
        .where(
          or(
            eq(transactions.categoryId, existing.id),
            eq(transactions.feeCategoryId, existing.id),
          ),
        )
        .limit(1);
      if (used)
        throw new FinanceError(
          "Jenis kategori yang pernah digunakan tidak dapat diubah.",
          "kind",
        );
    }
    return tx
      .update(categories)
      .set({ ...data, version: target.version + 1, updatedAt: new Date() })
      .where(eq(categories.id, target.id))
      .returning();
  });
}
export async function archiveCategory(
  db: Database,
  raw: unknown,
  archived: boolean,
) {
  const { id, version } = versionInput.parse(raw);
  return write(db, async (tx) => {
    const result = await tx
      .update(categories)
      .set({
        archivedAt: archived ? new Date() : null,
        version: version + 1,
        updatedAt: new Date(),
      })
      .where(and(eq(categories.id, id), eq(categories.version, version)))
      .returning();
    if (!result.length) conflict();
  });
}
export async function saveTransaction(db: Database, raw: unknown) {
  const data = transactionInput.parse(raw);
  return write(db, async (tx, timezone) => {
    const previous = data.id
      ? (
          await tx
            .select()
            .from(transactions)
            .where(
              and(eq(transactions.id, data.id), isNull(transactions.deletedAt)),
            )
        )[0]
      : undefined;
    if (data.id && (!previous || previous.version !== data.version)) conflict();
    const occurredAt = pastDate(data.occurredAt, timezone, "occurredAt");
    const sourceId = data.kind === "income" ? null : data.sourceId;
    const destinationId = data.kind === "expense" ? null : data.destinationId;
    const categoryId = data.kind === "transfer" ? null : data.categoryId;
    const ids = [sourceId, destinationId].filter((v): v is string => !!v);
    const selected = await tx
      .select({
        id: wallets.id,
        name: wallets.name,
        archivedAt: wallets.archivedAt,
        openedAt: wallets.openedAt,
      })
      .from(wallets)
      .where(inArray(wallets.id, ids));
    if (selected.length !== ids.length)
      throw new FinanceError("Kantong tidak ditemukan.");
    for (const wallet of selected) {
      const retained =
        previous &&
        (wallet.id === previous.sourceId ||
          wallet.id === previous.destinationId);
      if (wallet.archivedAt && !retained)
        throw new FinanceError(
          "Pulihkan kantong arsip sebelum mencatat transaksi.",
        );
      if (occurredAt < wallet.openedAt)
        throw new FinanceError(
          `Tanggal transaksi mendahului saldo awal kantong “${wallet.name}”.`,
          "occurredAt",
        );
    }
    if (categoryId) {
      const [category] = await tx
        .select()
        .from(categories)
        .where(eq(categories.id, categoryId));
      if (!category || category.kind !== data.kind)
        throw new FinanceError(
          "Kategori tidak sesuai jenis transaksi.",
          "categoryId",
        );
      if (category.archivedAt && previous?.categoryId !== category.id)
        throw new FinanceError("Pilih kategori yang aktif.", "categoryId");
    }
    if (data.feeCategoryId) {
      const [category] = await tx
        .select()
        .from(categories)
        .where(eq(categories.id, data.feeCategoryId));
      if (!category || category.kind !== "expense")
        throw new FinanceError("Pilih kategori pengeluaran.", "feeCategoryId");
      if (category.archivedAt && previous?.feeCategoryId !== category.id)
        throw new FinanceError("Pilih kategori yang aktif.", "feeCategoryId");
    }
    const values = {
      feeAmount: data.feeAmount,
      feeCategoryId: data.feeCategoryId,
      kind: data.kind,
      amount: data.amount,
      sourceId,
      destinationId,
      categoryId,
      occurredAt,
      note: data.note,
    };
    const [saved] = previous
      ? await tx
          .update(transactions)
          .set({
            ...values,
            version: previous.version + 1,
            updatedAt: new Date(),
          })
          .where(eq(transactions.id, previous.id))
          .returning()
      : await tx.insert(transactions).values(values).returning();
    await validateHistory(tx, [
      ...ids,
      ...[previous?.sourceId, previous?.destinationId].filter(
        (v): v is string => !!v,
      ),
    ]);
    return saved;
  });
}
export async function deleteTransaction(db: Database, raw: unknown) {
  const { id, version } = versionInput.parse(raw);
  return write(db, async (tx) => {
    const [previous] = await tx
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, id), isNull(transactions.deletedAt)));
    if (!previous || previous.version !== version) conflict();
    await tx
      .update(transactions)
      .set({
        deletedAt: new Date(),
        updatedAt: new Date(),
        version: version + 1,
      })
      .where(eq(transactions.id, id));
    await validateHistory(
      tx,
      [previous.sourceId, previous.destinationId].filter(
        (v): v is string => !!v,
      ),
    );
  });
}
export async function updateTimezone(db: Database, raw: unknown) {
  const timezone = timezoneInput.parse(raw);
  return write(db, (tx) =>
    tx.update(settings).set({ timezone }).where(eq(settings.id, 1)),
  );
}

export async function resetFinance(db: Database, raw: unknown) {
  z.object({ confirmation: z.literal("RESET") }).parse(raw);
  return write(db, async (tx) => {
    await tx.delete(transactions);
    await tx.delete(wallets);
    await tx.delete(categories);
  });
}
