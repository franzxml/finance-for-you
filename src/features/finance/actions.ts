"use server";

import { ZodError, z } from "zod";
import { revalidatePath } from "next/cache";
import { getDb } from "../../lib/db/client";
import * as finance from "./service";
import type { ActionResult } from "./types";

function databaseCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return;
  if ("code" in error && typeof error.code === "string") return error.code;
  return "cause" in error ? databaseCode(error.cause) : undefined;
}
async function perform(
  run: (db: finance.Database) => Promise<unknown>,
): Promise<ActionResult> {
  try {
    await run(getDb());
    revalidatePath("/", "layout");
    return { ok: true, message: "Perubahan berhasil disimpan." };
  } catch (error) {
    if (error instanceof ZodError)
      return {
        ok: false,
        message: "Periksa kembali isian Anda.",
        fields: Object.fromEntries(
          error.issues.map((issue) => [
            String(issue.path[0] ?? "form"),
            issue.message,
          ]),
        ),
      };
    if (error instanceof finance.FinanceError)
      return {
        ok: false,
        message: error.message,
        fields: error.field ? { [error.field]: error.message } : undefined,
      };
    const code = databaseCode(error);
    if (code === "23505")
      return {
        ok: false,
        message: "Nama sudah digunakan. Pilih nama lain.",
        fields: { name: "Nama sudah digunakan." },
      };
    if (code === "55P03" || code === "40001")
      return {
        ok: false,
        message: "Ada perubahan lain yang sedang diproses. Coba kembali.",
      };
    return {
      ok: false,
      message:
        "Penyimpanan belum dapat dikonfirmasi. Periksa data sebelum mencoba kembali.",
    };
  }
}
export async function walletAction(form: FormData, editing = false) {
  return perform((db) => {
    const fields = Object.fromEntries(form);
    const data = {
      ...fields,
      icon: fields.icon === "" ? null : fields.icon,
      color: fields.color === "" ? null : fields.color,
      targetBalance: fields.targetBalance === "" ? null : fields.targetBalance,
      logo: fields.logo === "remove" ? null : fields.logo,
    };
    return z.boolean().parse(editing)
      ? finance.editWallet(db, data)
      : finance.createWallet(db, data);
  });
}
export async function walletArchiveAction(data: unknown, archived: boolean) {
  return perform((db) =>
    finance.archiveWallet(db, data, z.boolean().parse(archived)),
  );
}
export async function categoryAction(data: unknown, identity?: unknown) {
  return perform((db) => finance.saveCategory(db, data, identity));
}
export async function categoryArchiveAction(data: unknown, archived: boolean) {
  return perform((db) =>
    finance.archiveCategory(db, data, z.boolean().parse(archived)),
  );
}
export async function transactionAction(data: unknown) {
  return perform((db) => finance.saveTransaction(db, data));
}
export async function transactionDeleteAction(data: unknown) {
  return perform((db) => finance.deleteTransaction(db, data));
}

export async function resetAction(data: unknown) {
  const result = await perform((db) => finance.resetFinance(db, data));
  return result.ok
    ? { ...result, message: "Seluruh data keuangan berhasil direset." }
    : result;
}
