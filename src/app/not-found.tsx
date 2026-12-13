import Link from "next/link";
import { PageHeading } from "../components/page-heading";

export default function NotFound() {
  return (
    <>
      <PageHeading title="Halaman tidak ditemukan" />
      <div className="panel state-panel">
        <Link href="/" className="button primary">
          Ke Dashboard
        </Link>
      </div>
    </>
  );
}
