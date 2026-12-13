"use client";

import { CircleAlert } from "lucide-react";
import { PageHeading } from "../components/page-heading";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <>
      <PageHeading title="Halaman belum dapat dimuat" />
      <div className="panel state-panel">
        <CircleAlert size={25} aria-hidden="true" />
        <p>Terjadi gangguan saat menyiapkan halaman.</p>
        <button className="button secondary" type="button" onClick={reset}>
          Coba lagi
        </button>
      </div>
    </>
  );
}
