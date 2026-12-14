import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { eq } from "drizzle-orm";
import { formatMessage, messages } from "../../src/lib/i18n";
import sharp from "sharp";
import * as schema from "../../src/lib/db/schema";
import {
  assertTestDatabase,
  connectionOptions,
  testDatabaseName,
} from "../../src/lib/db/config";
import {
  archiveCategory,
  archiveWallet,
  createWallet,
  deleteTransaction,
  editWallet,
  saveCategory,
  saveTransaction,
  resetFinance,
  updateTimezone,
} from "../../src/features/finance/service";
vi.mock("server-only", () => ({}));
vi.mock("../../src/lib/db/client", () => ({ getDb: () => db }));
import {
  readFinanceExport,
  readSnapshot,
} from "../../src/features/finance/repository";
import { GET as exportData } from "../../src/app/api/ekspor/route";
import { GET as getLogo } from "../../src/app/api/kantong/[id]/logo/route";

const url = process.env.TEST_DATABASE_URL;
if (!url)
  throw new Error(
    "TEST_DATABASE_URL wajib diatur ke database PostgreSQL khusus pengujian bernama finance_for_you_test_….",
  );
const databaseName = testDatabaseName(url, process.env.DATABASE_URL);
const pool = new Pool(connectionOptions(url, "TEST_DATABASE_URL"));
const db = drizzle(pool, { schema });
let source: schema.Wallet,
  target: schema.Wallet,
  income: string,
  expense: string;
const date = (day: number) => `2026-01-${String(day).padStart(2, "0")}T10:00`;
const entry = (
  kind: "income" | "expense" | "transfer",
  amount: string,
  day = 3,
) => ({
  kind,
  amount,
  sourceId: kind === "income" ? null : source.id,
  destinationId: kind === "expense" ? null : target.id,
  categoryId: kind === "income" ? income : kind === "expense" ? expense : null,
  occurredAt: date(day),
  note: "",
});
async function balance(id: string) {
  const result = await pool.query<{ balance: string }>(
    `SELECT (opening_balance + COALESCE((SELECT SUM(CASE WHEN destination_id = $1 THEN amount ELSE -amount - fee_amount END) FROM transactions WHERE deleted_at IS NULL AND (source_id = $1 OR destination_id = $1)), 0))::text AS balance FROM wallets WHERE id = $1`,
    [id],
  );
  return result.rows[0].balance;
}
beforeAll(async () => {
  await assertTestDatabase(pool, databaseName);
  await migrate(db, { migrationsFolder: "drizzle" });
});
beforeEach(async () => {
  await assertTestDatabase(pool, databaseName);
  await pool.query(
    "TRUNCATE transactions, wallets, categories, settings RESTART IDENTITY CASCADE",
  );
  await db.insert(schema.settings).values({ id: 1 });
  [source, target] = await Promise.all([
    createWallet(db, {
      name: "Tunai",
      kind: "cash",
      openingBalance: "1000",
      openedAt: date(1),
    }),
    createWallet(db, {
      name: "Bank",
      kind: "bank",
      openingBalance: "0",
      openedAt: date(1),
    }),
  ]);
  [income, expense] = (
    await db
      .insert(schema.categories)
      .values([
        { name: "Gaji", kind: "income" },
        { name: "Makanan", kind: "expense" },
      ])
      .returning()
  ).map((c) => c.id);
});
afterAll(async () => {
  await pool.end();
});

describe("integritas keuangan PostgreSQL", () => {
  it("mengelola biaya transfer secara atomik dan menghitungnya sebagai pengeluaran", async () => {
    const saved = await saveTransaction(db, {
      ...entry("transfer", "300"),
      feeAmount: "25",
      feeCategoryId: expense,
    });
    expect(await balance(source.id)).toBe("675");
    expect(await balance(target.id)).toBe("300");
    const snapshot = await readSnapshot({
      period: "custom",
      start: "2026-01-01",
      end: "2026-01-31",
    });
    expect(snapshot.expense).toBe("25");
    expect(snapshot.spending).toEqual([{ name: "Makanan", amount: "25" }]);
    await expect(
      saveTransaction(db, {
        ...entry("transfer", "990"),
        feeAmount: "11",
        feeCategoryId: expense,
        id: saved.id,
        version: saved.version,
      }),
    ).rejects.toThrow();
    expect(await balance(source.id)).toBe("675");
    await deleteTransaction(db, { id: saved.id, version: saved.version });
    expect(await balance(source.id)).toBe("1000");
    expect(await balance(target.id)).toBe("0");
  });
  it("mereset seluruh data termasuk arsip dan penghapusan logis, mempertahankan zona, lalu dapat digunakan kembali", async () => {
    await updateTimezone(db, "Asia/Makassar");
    const removed = await saveTransaction(db, entry("expense", "20"));
    await deleteTransaction(db, { id: removed.id, version: removed.version });
    await archiveWallet(db, { id: source.id, version: source.version }, true);
    const [category] = await db
      .select()
      .from(schema.categories)
      .where(eq(schema.categories.id, expense));
    await archiveCategory(
      db,
      { id: category.id, version: category.version },
      true,
    );
    await expect(resetFinance(db, { confirmation: "salah" })).rejects.toThrow();
    expect(await db.select().from(schema.wallets)).toHaveLength(2);
    await resetFinance(db, { confirmation: "RESET" });
    expect(await db.select().from(schema.transactions)).toHaveLength(0);
    expect(await db.select().from(schema.wallets)).toHaveLength(0);
    expect(await db.select().from(schema.categories)).toHaveLength(0);
    expect((await db.select().from(schema.settings))[0].timezone).toBe(
      "Asia/Makassar",
    );
    await resetFinance(db, { confirmation: "RESET" });
    const newWallet = await createWallet(db, {
      name: "Baru",
      kind: "cash",
      openingBalance: "0",
      openedAt: date(1),
    });
    const [newCategory] = await saveCategory(db, {
      name: "Baru",
      kind: "income",
    });
    await saveTransaction(db, {
      kind: "income",
      amount: "100",
      sourceId: null,
      destinationId: newWallet.id,
      categoryId: newCategory.id,
      occurredAt: date(2),
      note: "",
    });
    expect(await balance(newWallet.id)).toBe("100");
    expect(await db.select().from(schema.wallets)).toHaveLength(1);
    expect(await db.select().from(schema.categories)).toHaveLength(1);
  });
  it("membatalkan semua penghapusan ketika reset gagal", async () => {
    await saveTransaction(db, entry("expense", "20"));
    await pool.query(
      `CREATE FUNCTION reset_test_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test failure'; END $$`,
    );
    await pool.query(
      `CREATE TRIGGER reset_test_fail BEFORE DELETE ON wallets FOR EACH ROW EXECUTE FUNCTION reset_test_fail()`,
    );
    try {
      await expect(
        resetFinance(db, { confirmation: "RESET" }),
      ).rejects.toThrow();
      expect(await db.select().from(schema.transactions)).toHaveLength(1);
      expect(await db.select().from(schema.wallets)).toHaveLength(2);
      expect(await db.select().from(schema.categories)).toHaveLength(2);
    } finally {
      await pool.query("DROP TRIGGER reset_test_fail ON wallets");
      await pool.query("DROP FUNCTION reset_test_fail()");
    }
  });
  it("menunggu kunci pengaturan sebelum reset", async () => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT id FROM settings WHERE id = 1 FOR UPDATE");
      let finished = false;
      const resetting = resetFinance(db, { confirmation: "RESET" }).then(() => {
        finished = true;
      });
      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(finished).toBe(false);
      await client.query("COMMIT");
      await resetting;
      expect(await db.select().from(schema.wallets)).toHaveLength(0);
    } finally {
      await client.query("ROLLBACK");
      client.release();
    }
  });

  it("mencatat pemasukan, pengeluaran, dan transfer tanpa penghitungan ganda", async () => {
    await saveTransaction(db, entry("income", "500", 2));
    await saveTransaction(db, entry("expense", "200", 3));
    const before =
      BigInt(await balance(source.id)) + BigInt(await balance(target.id));
    await saveTransaction(db, entry("transfer", "300", 4));
    expect(await balance(source.id)).toBe("500");
    expect(await balance(target.id)).toBe("800");
    expect(
      BigInt(await balance(source.id)) + BigInt(await balance(target.id)),
    ).toBe(before);
  });
  it("mengedit nominal, jenis, kantong, dan tanggal secara konsisten", async () => {
    await saveTransaction(db, entry("income", "500", 2));
    const tx = await saveTransaction(db, entry("expense", "200"));
    const edited = await saveTransaction(db, {
      ...entry("transfer", "400", 4),
      id: tx.id,
      version: tx.version,
    });
    expect(await balance(source.id)).toBe("600");
    expect(await balance(target.id)).toBe("900");
    const expense = await saveTransaction(db, {
      ...entry("expense", "100", 5),
      sourceId: target.id,
      id: edited.id,
      version: edited.version,
    });
    expect(await balance(source.id)).toBe("1000");
    expect(await balance(target.id)).toBe("400");
    await deleteTransaction(db, { id: expense.id, version: expense.version });
    expect(await balance(target.id)).toBe("500");
  });
  it("mengembalikan kedua sisi transfer saat dihapus", async () => {
    const tx = await saveTransaction(db, entry("transfer", "300"));
    await deleteTransaction(db, { id: tx.id, version: tx.version });
    expect(await balance(source.id)).toBe("1000");
    expect(await balance(target.id)).toBe("0");
    expect(
      (
        await db
          .select()
          .from(schema.transactions)
          .where(eq(schema.transactions.id, tx.id))
      )[0].deletedAt,
    ).not.toBeNull();
  });
  it("menolak saldo tidak mencukupi dan transfer yang sama tanpa menyimpan sebagian", async () => {
    await expect(
      saveTransaction(db, entry("transfer", "1001")),
    ).rejects.toThrow(/tidak mencukupi|insufficient funds/);
    await expect(
      saveTransaction(db, {
        ...entry("transfer", "1"),
        destinationId: source.id,
      }),
    ).rejects.toThrow();
    expect(await balance(source.id)).toBe("1000");
    expect(await balance(target.id)).toBe("0");
    expect(await db.select().from(schema.transactions)).toHaveLength(0);
  });
  it("menolak pengeluaran mundur yang menyebabkan saldo historis negatif", async () => {
    await saveTransaction(db, {
      ...entry("income", "1000", 5),
      destinationId: source.id,
    });
    await saveTransaction(db, entry("expense", "1500", 6));
    await expect(
      saveTransaction(db, entry("expense", "1100", 4)),
    ).rejects.toThrow(/tidak mencukupi|insufficient funds/);
    expect(await balance(source.id)).toBe("500");
  });
  it("menolak hapus pemasukan yang dibutuhkan transaksi kemudian", async () => {
    const tx = await saveTransaction(db, {
      ...entry("income", "1000", 2),
      destinationId: source.id,
    });
    await saveTransaction(db, entry("expense", "1500", 3));
    await expect(
      deleteTransaction(db, { id: tx.id, version: tx.version }),
    ).rejects.toThrow(/tidak mencukupi|insufficient funds/);
    expect(await balance(source.id)).toBe("500");
  });
  it("rollback edit transaksi ketika tanggal baru membuat saldo negatif", async () => {
    const tx = await saveTransaction(db, {
      ...entry("income", "1000", 2),
      destinationId: source.id,
    });
    await saveTransaction(db, entry("expense", "1500", 3));
    await expect(
      saveTransaction(db, {
        ...entry("income", "1000", 4),
        destinationId: source.id,
        id: tx.id,
        version: tx.version,
      }),
    ).rejects.toThrow(/tidak mencukupi|insufficient funds/);
    expect(
      (
        await db
          .select()
          .from(schema.transactions)
          .where(eq(schema.transactions.id, tx.id))
      )[0].version,
    ).toBe(1);
  });
  it("menserialisasi dua pengeluaran bersamaan", async () => {
    const results = await Promise.allSettled([
      saveTransaction(db, entry("expense", "700")),
      saveTransaction(db, entry("expense", "700")),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(await balance(source.id)).toBe("300");
  });
  it("menolak formulir lama dan mempertahankan hasil edit terakhir", async () => {
    const tx = await saveTransaction(db, entry("expense", "100"));
    await saveTransaction(db, {
      ...entry("expense", "200"),
      id: tx.id,
      version: tx.version,
    });
    await expect(
      deleteTransaction(db, { id: tx.id, version: tx.version }),
    ).rejects.toThrow(messages.thisRecordHasChangedReload);
    expect(await balance(source.id)).toBe("800");
  });
  it("menolak kategori salah jenis serta tanggal sebelum saldo awal dan masa depan", async () => {
    await expect(
      saveTransaction(db, { ...entry("expense", "100"), categoryId: income }),
    ).rejects.toThrow(messages.theCategoryDoesNotMatch);
    await expect(
      saveTransaction(db, {
        ...entry("expense", "100"),
        occurredAt: "2025-12-31T10:00",
      }),
    ).rejects.toThrow(
      formatMessage(messages.beforeOpeningBalance, { wallet: source.name }),
    );
    await expect(
      saveTransaction(db, {
        ...entry("expense", "100"),
        occurredAt: "2099-01-01T10:00",
      }),
    ).rejects.toThrow(messages.theDateCannotBeIn);
  });
  it("menjaga saldo awal tetap dan mendukung arsip serta pemulihan", async () => {
    await editWallet(db, {
      id: source.id,
      version: 1,
      name: "Tunai baru",
      kind: "cash",
      note: "",
      openingBalance: "9999",
    });
    expect(await balance(source.id)).toBe("1000");
    await archiveWallet(db, { id: source.id, version: 2 }, true);
    await expect(saveTransaction(db, entry("expense", "10"))).rejects.toThrow(
      messages.restoreTheArchivedWalletBefore,
    );
    await archiveWallet(db, { id: source.id, version: 3 }, false);
    await saveTransaction(db, entry("expense", "10"));
    expect(await balance(source.id)).toBe("990");
  });
  it("mempertahankan kategori yang digunakan dan memvalidasi zona waktu", async () => {
    await saveTransaction(db, entry("expense", "100"));
    await expect(
      saveCategory(
        db,
        { name: "Makanan", kind: "income" },
        { id: expense, version: 1 },
      ),
    ).rejects.toThrow(messages.theTypeOfACategory);
    await archiveCategory(db, { id: expense, version: 1 }, true);
    await expect(
      saveTransaction(db, entry("expense", "100", 4)),
    ).rejects.toThrow(messages.selectAnActiveCategory);
    await updateTimezone(db, "Asia/Makassar");
    expect((await db.select().from(schema.settings))[0].timezone).toBe(
      "Asia/Makassar",
    );
    await expect(updateTimezone(db, "Invalid/Zone")).rejects.toThrow();
  });
  it("menghitung nominal besar tanpa floating point", async () => {
    await saveTransaction(db, {
      ...entry("income", "9007199254740993", 2),
      destinationId: source.id,
    });
    await saveTransaction(db, entry("expense", "1", 3));
    expect(await balance(source.id)).toBe("9007199254741992");
  });
  it("menyimpan dan mengosongkan tampilan serta target kantong tanpa mengubah saldo awal", async () => {
    const wallet = await createWallet(db, {
      name: "Dana Darurat",
      kind: "savings",
      openingBalance: "100",
      openedAt: date(1),
      icon: "home",
      color: "purple",
      targetBalance: "99999999999999999999",
    });
    const [category] = await saveCategory(db, {
      name: "Liburan",
      kind: "expense",
      icon: "plane",
      color: "blue",
    });
    const baseEdit = {
      id: wallet.id,
      name: wallet.name,
      kind: wallet.kind,
      note: "Catatan",
    };
    await editWallet(db, { ...baseEdit, version: 1 });
    const snapshot = await readSnapshot({});
    expect(snapshot.wallets.find((w) => w.id === wallet.id)).toMatchObject({
      balance: "100",
      targetBalance: "99999999999999999999",
      color: "purple",
      icon: "home",
    });
    expect(snapshot.categories.find((c) => c.id === category.id)).toMatchObject(
      { icon: "plane", color: "blue" },
    );
    await expect(
      editWallet(db, { ...baseEdit, version: 2, targetBalance: "0" }),
    ).rejects.toThrow();
    await expect(
      saveCategory(db, {
        name: "Pilihan salah",
        kind: "expense",
        color: "invalid",
      }),
    ).rejects.toThrow();
    await editWallet(db, {
      ...baseEdit,
      version: 2,
      targetBalance: null,
      icon: null,
      color: null,
    });
    expect(
      (await readSnapshot({})).wallets.find((w) => w.id === wallet.id),
    ).toMatchObject({
      balance: "100",
      targetBalance: null,
      icon: null,
      color: null,
    });
  });
  it("menyimpan, mengganti, dan menghapus logo kantong dengan pemeriksaan versi", async () => {
    const image = (background: string) =>
      sharp({ create: { width: 320, height: 160, channels: 3, background } })
        .png()
        .toBuffer();
    const original = new File(
      [new Uint8Array(await image("green"))],
      "logo.png",
      {
        type: "image/png",
      },
    );
    const replacement = new File(
      [new Uint8Array(await image("blue"))],
      "logo.png",
      {
        type: "image/png",
      },
    );
    const wallet = await createWallet(db, {
      name: "Kantong logo",
      kind: "bank",
      openingBalance: "50",
      openedAt: date(1),
      logo: original,
    });
    const identity = { id: wallet.id, name: wallet.name, kind: wallet.kind };
    const loadLogo = (version: number) =>
      getLogo(new Request(`https://example.test/logo?v=${version}`), {
        params: Promise.resolve({ id: wallet.id }),
      });
    const logo = await loadLogo(wallet.version);
    expect(logo.status).toBe(200);
    expect(logo.headers.get("Content-Type")).toBe("image/webp");
    expect(logo.headers.get("Cache-Control")).toBe("no-store");
    expect(
      await sharp(Buffer.from(await logo.arrayBuffer())).metadata(),
    ).toMatchObject({ format: "webp", width: 192, height: 96 });
    expect((await readSnapshot({})).wallets).toContainEqual(
      expect.objectContaining({ id: wallet.id, hasLogo: true }),
    );

    await editWallet(db, { ...identity, version: 1, note: "Simpan logo" });
    await expect(
      loadLogo(2)
        .then((res) => res.arrayBuffer())
        .then((value) => Buffer.from(value).toString("base64")),
    ).resolves.toBe(wallet.logoWebp);
    await expect(
      editWallet(db, { ...identity, version: 1, logo: null }),
    ).rejects.toThrow(messages.thisRecordHasChangedReload);

    await editWallet(db, { ...identity, version: 2, logo: replacement });
    expect((await loadLogo(2)).status).toBe(404);
    const updated = await loadLogo(3);
    expect(updated.status).toBe(200);
    expect(
      Buffer.from(await updated.arrayBuffer()).toString("base64"),
    ).not.toBe(wallet.logoWebp);

    await editWallet(db, { ...identity, version: 3, logo: null });
    expect((await loadLogo(4)).status).toBe(404);
    expect((await readSnapshot({})).wallets).toContainEqual(
      expect.objectContaining({ id: wallet.id, hasLogo: false, balance: "50" }),
    );
  });
  it("menolak berkas logo rusak, format lain, dan ukuran berlebih", async () => {
    const wallet = {
      name: source.name,
      kind: source.kind,
      id: source.id,
      version: source.version,
    };
    const fake = new File(["<svg/>"], "logo.png", { type: "image/png" });
    const truncated = new File(
      [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])],
      "logo.png",
      { type: "image/png" },
    );
    const oversized = new File(
      [new Uint8Array(2 * 1024 * 1024 + 1)],
      "logo.png",
    );
    for (const logo of [fake, truncated, oversized]) {
      await expect(editWallet(db, { ...wallet, logo })).rejects.toThrow();
    }
    const [unchanged] = await db
      .select()
      .from(schema.wallets)
      .where(eq(schema.wallets.id, source.id));
    expect(unchanged).toMatchObject({
      version: source.version,
      logoWebp: null,
    });
  });
  it("mengekspor seluruh periode dan arsip dengan nominal serta urutan yang presisi", async () => {
    for (let i = 0; i < 26; i++)
      await saveTransaction(db, entry("income", "10", 2));
    const large = await saveTransaction(db, {
      ...entry("income", "99999999999999999999", 2),
      note: "Nominal besar",
    });
    const deleted = await saveTransaction(db, {
      ...entry("income", "10", 2),
      note: "Terhapus",
    });
    await deleteTransaction(db, { id: deleted.id, version: deleted.version });
    const logo = await sharp({
      create: { width: 8, height: 8, channels: 3, background: "green" },
    })
      .webp()
      .toBuffer();
    await editWallet(db, {
      id: target.id,
      version: target.version,
      name: target.name,
      kind: target.kind,
      logo: new File([new Uint8Array(logo)], "logo.webp", {
        type: "image/webp",
      }),
    });
    await archiveWallet(
      db,
      { id: target.id, version: target.version + 1 },
      true,
    );
    await archiveCategory(db, { id: income, version: 1 }, true);
    expect(
      (await readSnapshot({ period: "month", anchor: "2026-02-01" }))
        .transactions,
    ).toHaveLength(0);
    const response = await exportData();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Disposition")).toContain("attachment");
    const exported = await response.json();
    expect({ ...exported, exportedAt: undefined }).toEqual({
      ...JSON.parse(JSON.stringify(await readFinanceExport())),
      exportedAt: undefined,
    });
    expect(exported).toMatchObject({
      schemaVersion: 1,
      timezone: "Asia/Jakarta",
    });
    expect(exported.wallets).toContainEqual(
      expect.objectContaining({
        id: target.id,
        archivedAt: expect.any(String),
        logoWebp: expect.any(String),
      }),
    );
    expect(exported.categories).toContainEqual(
      expect.objectContaining({ id: income, archivedAt: expect.any(String) }),
    );
    expect(exported.transactions).toHaveLength(27);
    expect(exported.transactions[26]).toMatchObject({
      id: large.id,
      amount: "99999999999999999999",
      sequence: large.sequence.toString(),
      destinationId: target.id,
      categoryId: income,
    });
    expect(
      exported.transactions.some(
        (entry: { id: string }) => entry.id === deleted.id,
      ),
    ).toBe(false);
  });
  it("menjalankan migrasi kembali tanpa mengubah data", async () => {
    await migrate(db, { migrationsFolder: "drizzle" });
    await migrate(db, { migrationsFolder: "drizzle" });
    expect(await balance(source.id)).toBe("1000");
    const result = await pool.query(
      "SELECT count(*)::int AS total FROM drizzle.__drizzle_migrations",
    );
    expect(result.rows[0].total).toBe(5);
  });
  it("menghasilkan dashboard dan laporan dari snapshot konsisten tanpa menggandakan transfer", async () => {
    await saveTransaction(db, entry("income", "500", 2));
    await saveTransaction(db, {
      ...entry("expense", "200", 3),
      note: "Makan siang",
    });
    await saveTransaction(db, entry("transfer", "300", 4));
    const snapshot = await readSnapshot({
      period: "month",
      anchor: "2026-01-15",
    });
    expect(snapshot.totalBalance).toBe("1300");
    expect(snapshot.income).toBe("500");
    expect(snapshot.expense).toBe("200");
    expect(snapshot.net).toBe("300");
    expect(snapshot.transactions).toHaveLength(3);
    expect(snapshot.spending).toEqual([{ name: "Makanan", amount: "200" }]);
    expect(snapshot.trend.reduce((s, p) => s + BigInt(p.income), 0n)).toBe(
      500n,
    );
    const filtered = await readSnapshot({
      period: "month",
      anchor: "2026-01-15",
      kind: "expense",
      wallet: source.id,
      category: expense,
      q: "Makan siang",
    });
    expect(filtered.count).toBe(1);
    expect(filtered.totalBalance).toBe("1300");
    expect(
      (await readSnapshot({ period: "month", anchor: "2026-02-15" })).count,
    ).toBe(0);
    expect(
      (
        await readSnapshot({
          period: "month",
          anchor: "2026-01-15",
          q: "%' OR 1=1 --",
        })
      ).count,
    ).toBe(0);
  });
  it("memaginasi riwayat dan membatasi halaman ke rentang yang tersedia", async () => {
    for (let i = 0; i < 27; i++)
      await saveTransaction(db, entry("income", "1", 2));
    const snapshot = await readSnapshot({
      period: "month",
      anchor: "2026-01-01",
      page: "99",
    });
    expect(snapshot.page).toBe(2);
    expect(snapshot.count).toBe(27);
    expect(snapshot.transactions).toHaveLength(2);
  });
  it("memvalidasi kantong tujuan lama saat transfer dialihkan ke kantong lain", async () => {
    const third = await createWallet(db, {
      name: "Tabungan",
      kind: "savings",
      openingBalance: "0",
      openedAt: date(1),
    });
    const transfer = await saveTransaction(db, entry("transfer", "300", 2));
    await saveTransaction(db, {
      ...entry("expense", "200", 3),
      sourceId: target.id,
    });
    await expect(
      saveTransaction(db, {
        ...entry("transfer", "300", 2),
        destinationId: third.id,
        id: transfer.id,
        version: transfer.version,
      }),
    ).rejects.toThrow(/tidak mencukupi|insufficient funds/);
    expect(await balance(source.id)).toBe("700");
    expect(await balance(target.id)).toBe("100");
    expect(await balance(third.id)).toBe("0");
  });
  it("menghapus pemasukan yang tidak digunakan dan menjaga urutan waktu identik", async () => {
    const added = await saveTransaction(db, entry("income", "100", 2));
    await deleteTransaction(db, { id: added.id, version: added.version });
    expect(await balance(target.id)).toBe("0");
    await saveTransaction(db, entry("income", "100", 3));
    await saveTransaction(db, {
      ...entry("expense", "100", 3),
      sourceId: target.id,
    });
    expect(await balance(target.id)).toBe("0");
  });
});
