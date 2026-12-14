import { messages } from "../../lib/i18n";
import type { Metadata } from "next";
import { FinanceScreen } from "../../features/finance/screen";
import type { SearchParams } from "../../features/finance/repository";

export const metadata: Metadata = { title: messages.transactions };
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return <FinanceScreen section="transaksi" params={await searchParams} />;
}
