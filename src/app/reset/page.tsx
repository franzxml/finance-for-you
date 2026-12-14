import { messages } from "../../lib/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { PageHeading } from "../../components/page-heading";
import { ExportButton } from "../../features/finance/dashboard-actions";
import { ResetForm } from "../../features/finance/reset-form";

export const metadata: Metadata = { title: messages.resetFinancialData };

export default function ResetPage() {
  return (
    <>
      <PageHeading title={messages.resetFinancialData}>
        <Link href="/" className="button secondary">
          {messages.backToDashboard}
        </Link>
      </PageHeading>
      <section className="panel reset-panel" aria-labelledby="reset-title">
        <CircleAlert size={26} aria-hidden="true" />
        <h2 id="reset-title">{messages.yourDataWillBePermanently}</h2>
        <p>{messages.resetDeletesAllTransactionsWallets}</p>
        <ExportButton />
        <ResetForm />
      </section>
    </>
  );
}
