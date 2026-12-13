import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { PageHeading } from "../../components/page-heading";
import { ExportButton } from "../../features/finance/dashboard-actions";
import { ResetForm } from "../../features/finance/reset-form";

export const metadata: Metadata = { title: "Reset data keuangan" };

export default function ResetPage() {
  return (
    <>
      <PageHeading title="Reset data keuangan">
        <Link href="/" className="button secondary">
          Kembali ke Dashboard
        </Link>
      </PageHeading>
      <section className="panel reset-panel" aria-labelledby="reset-title">
        <CircleAlert size={26} aria-hidden="true" />
        <h2 id="reset-title">Data akan dihapus permanen</h2>
        <p>
          Reset menghapus seluruh transaksi, kantong, dan kategori, termasuk
          kategori bawaan serta data yang telah diarsipkan atau dihapus. Zona
          waktu tersimpan akan tetap digunakan.
        </p>
        <ExportButton />
        <ResetForm />
      </section>
    </>
  );
}
