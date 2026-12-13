import type { FinanceColor, FinanceIcon } from "./appearance";

export type WalletView = {
  id: string;
  name: string;
  kind: "cash" | "bank" | "ewallet" | "savings" | "other";
  note: string;
  openingBalance: string;
  targetBalance: string | null;
  icon: FinanceIcon | null;
  color: FinanceColor | null;
  hasLogo: boolean;
  createdAt: string;
  openedAt: string;
  archivedAt: string | null;
  version: number;
  balance: string;
};
export type CategoryView = {
  id: string;
  name: string;
  kind: "income" | "expense";
  builtin: boolean;
  icon: FinanceIcon | null;
  color: FinanceColor | null;
  archivedAt: string | null;
  version: number;
};
export type TransactionView = {
  id: string;
  kind: "income" | "expense" | "transfer";
  amount: string;
  feeAmount: string;
  feeCategoryId: string | null;
  sourceId: string | null;
  destinationId: string | null;
  categoryId: string | null;
  occurredAt: string;
  note: string;
  version: number;
};
export type TrendPoint = { label: string; income: string; expense: string };
export type Snapshot = {
  timezone: string;
  wallets: WalletView[];
  categories: CategoryView[];
  transactions: TransactionView[];
  totalBalance: string;
  income: string;
  expense: string;
  net: string;
  count: number;
  page: number;
  trend: TrendPoint[];
  spending: { name: string; amount: string }[];
  range: { start: string; end: string; anchor: string };
  period: "day" | "week" | "month" | "year" | "custom";
};
export type ActionResult = {
  ok: boolean;
  message: string;
  fields?: Record<string, string>;
};
