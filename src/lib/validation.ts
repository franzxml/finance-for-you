import { messages } from "./i18n";
import { z } from "zod";
import { isTimezone } from "./dates";
import { parseMoney } from "./money";
import { financeColors, financeIcons } from "../features/finance/appearance";
import {
  walletLogoFormatError,
  walletLogoSizeError,
  walletLogoUploadLimit,
} from "../features/finance/wallet-logo";

const name = z
  .string()
  .trim()
  .min(1, messages.aNameIsRequired)
  .max(80, messages.theNameCannotExceed80);
const amount = (zero = false) =>
  z.string().transform((v, ctx) => {
    try {
      return parseMoney(v.trim(), zero);
    } catch (e) {
      ctx.addIssue({ code: "custom", message: (e as Error).message });
      return z.NEVER;
    }
  });
const appearance = {
  icon: z.enum(financeIcons).nullish(),
  color: z.enum(financeColors).nullish(),
};
export const walletInput = z.object({
  ...appearance,
  targetBalance: amount().nullish(),
  logo: z
    .file({ error: walletLogoFormatError })
    .min(1, walletLogoFormatError)
    .max(walletLogoUploadLimit, walletLogoSizeError)
    .nullish(),
  name,
  kind: z.enum(["cash", "bank", "ewallet", "savings", "other"]),
  note: z.string().trim().max(1000).default(""),
  openingBalance: amount(true),
  openedAt: z.string(),
});
export const walletEditInput = walletInput
  .omit({ openingBalance: true, openedAt: true })
  .extend({ id: z.uuid(), version: z.coerce.number().int().positive() });
export const categoryInput = z.object({
  ...appearance,
  name,
  kind: z.enum(["income", "expense"]),
});
export const transactionInput = z
  .object({
    id: z.uuid().optional(),
    version: z.coerce.number().int().positive().optional(),
    kind: z.enum(["income", "expense", "transfer"]),
    amount: amount(),
    feeAmount: amount(true).default("0"),
    feeCategoryId: z.uuid().nullable().default(null),
    sourceId: z.uuid().nullable(),
    destinationId: z.uuid().nullable(),
    categoryId: z.uuid().nullable(),
    occurredAt: z.string(),
    note: z
      .string()
      .trim()
      .max(1000, messages.theNoteCannotExceed1)
      .default(""),
  })
  .superRefine((t, ctx) => {
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    if (t.kind !== "income" && !t.sourceId)
      fail("sourceId", messages.selectASourceWallet);
    if (t.kind !== "expense" && !t.destinationId)
      fail("destinationId", messages.selectADestinationWallet);
    if (t.kind === "transfer" && t.sourceId === t.destinationId)
      fail("destinationId", messages.theDestinationWalletMustBe);
    if (t.kind !== "transfer" && !t.categoryId)
      fail("categoryId", messages.selectACategory);
    if (t.kind !== "transfer" && (t.feeAmount !== "0" || t.feeCategoryId))
      fail("feeAmount", messages.feesAreOnlyAvailableFor);
    if (t.kind === "transfer" && (t.feeAmount !== "0") !== !!t.feeCategoryId)
      fail("feeCategoryId", messages.selectACategoryForThe);
    if ((t.id && !t.version) || (!t.id && t.version))
      fail("version", messages.invalidTransactionVersion);
  });
export const timezoneInput = z
  .string()
  .refine(isTimezone, messages.invalidTimeZone);
export const versionInput = z.object({
  id: z.uuid(),
  version: z.coerce.number().int().positive(),
});
