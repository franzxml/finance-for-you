"use client";

import { useId, useState } from "react";
import Form from "next/form";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { Field } from "../../components/field";
import { periodLabels } from "../../lib/dates";
import type { Snapshot } from "./types";

const calendarFormat = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeZone: "UTC",
});
const calendarDate = (day: string) => new Date(day + "T00:00:00Z");

export function Filters({
  data,
  detailed = false,
}: {
  data: Pick<Snapshot, "period" | "range" | "wallets" | "categories">;
  detailed?: boolean;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const searchId = useId();
  const [period, setPeriod] = useState(data.period);
  const range = calendarFormat.formatRange(
    calendarDate(data.range.start),
    calendarDate(data.range.end),
  );
  const detailCount = ["wallet", "kind", "category"].filter((key) =>
    params.get(key),
  ).length;
  const applied = [...params].some(([key, value]) => key !== "page" && !!value);

  return (
    <Form
      action={pathname}
      className="filters"
      onInvalidCapture={(event) => {
        if (event.target instanceof HTMLElement) {
          const details = event.target.closest("details");
          if (details) details.open = true;
        }
      }}
    >
      {detailed && (
        <div className="search-controls">
          <div className="field">
            <label htmlFor={searchId}>Cari transaksi</label>
            <span className="search-input">
              <Search size={18} aria-hidden="true" />
              <input
                id={searchId}
                type="search"
                name="q"
                placeholder="Catatan, kantong, kategori"
                maxLength={200}
                defaultValue={params.get("q") ?? ""}
              />
            </span>
          </div>
          <button className="button secondary" type="submit">
            Cari
          </button>
        </div>
      )}
      <div className="filter-tools">
        <details className="filter-disclosure">
          <summary aria-label={detailed ? undefined : "Periode " + range}>
            {detailed ? (
              <SlidersHorizontal size={17} aria-hidden="true" />
            ) : (
              <CalendarDays size={17} aria-hidden="true" />
            )}
            <span>
              {detailed ? (
                <>
                  Filter
                  {detailCount > 0 && (
                    <span className="filter-count"> {detailCount}</span>
                  )}
                </>
              ) : (
                range
              )}
            </span>
            <ChevronDown
              className="disclosure-chevron"
              size={17}
              aria-hidden="true"
            />
          </summary>
          <div className="filter-body">
            <div className="filter-fields">
              <Field label="Periode">
                <select
                  name="period"
                  value={period}
                  onChange={(event) =>
                    setPeriod(event.target.value as Snapshot["period"])
                  }
                >
                  {Object.entries(periodLabels).map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              {period === "custom" ? (
                <>
                  <Field label="Tanggal mulai">
                    <input
                      name="start"
                      type="date"
                      defaultValue={data.range.start}
                      required
                    />
                  </Field>
                  <Field label="Tanggal akhir">
                    <input
                      name="end"
                      type="date"
                      defaultValue={data.range.end}
                      required
                    />
                  </Field>
                </>
              ) : (
                <Field label="Tanggal acuan">
                  <input
                    name="anchor"
                    type="date"
                    defaultValue={data.range.anchor}
                    required
                  />
                </Field>
              )}
            </div>
            {detailed && (
              <div className="filter-fields">
                <Field label="Kantong">
                  <select
                    name="wallet"
                    defaultValue={params.get("wallet") ?? ""}
                  >
                    <option value="">Semua kantong</option>
                    {data.wallets.map((wallet) => (
                      <option key={wallet.id} value={wallet.id}>
                        {wallet.name}
                        {wallet.archivedAt ? " (arsip)" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Jenis transaksi">
                  <select name="kind" defaultValue={params.get("kind") ?? ""}>
                    <option value="">Semua jenis</option>
                    <option value="income">Pemasukan</option>
                    <option value="expense">Pengeluaran</option>
                    <option value="transfer">Transfer</option>
                  </select>
                </Field>
                <Field label="Kategori">
                  <select
                    name="category"
                    defaultValue={params.get("category") ?? ""}
                  >
                    <option value="">Semua kategori</option>
                    {data.categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name} ·{" "}
                        {category.kind === "income"
                          ? "Pemasukan"
                          : "Pengeluaran"}
                        {category.archivedAt ? " (arsip)" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
            <button className="button primary" type="submit">
              Terapkan filter
            </button>
          </div>
        </details>
        {detailed && <span className="filter-range">{range}</span>}
        {applied && (
          <Link className="text-link" href={pathname}>
            Bersihkan filter
          </Link>
        )}
      </div>
      {detailed && detailCount > 0 && (
        <ul className="applied-filters" aria-label="Filter aktif">
          {params.get("wallet") && (
            <li>
              Kantong:{" "}
              {data.wallets.find((wallet) => wallet.id === params.get("wallet"))
                ?.name ?? "Tidak ditemukan"}
            </li>
          )}
          {params.get("kind") && (
            <li>
              {params.get("kind") === "income"
                ? "Pemasukan"
                : params.get("kind") === "expense"
                  ? "Pengeluaran"
                  : "Transfer"}
            </li>
          )}
          {params.get("category") && (
            <li>
              Kategori:{" "}
              {data.categories.find(
                (category) => category.id === params.get("category"),
              )?.name ?? "Tidak ditemukan"}
            </li>
          )}
        </ul>
      )}
    </Form>
  );
}

export function Pagination({ count, page }: { count: number; page: number }) {
  const params = useSearchParams();
  const pathname = usePathname();
  if (count <= 25) return null;
  function link(nextPage: number) {
    const next = new URLSearchParams(params);
    next.set("page", String(nextPage));
    return pathname + "?" + next;
  }
  return (
    <nav aria-label="Halaman transaksi" className="pagination">
      <span>
        {(page - 1) * 25 + 1}–{Math.min(page * 25, count)} dari {count}{" "}
        transaksi
      </span>
      <div>
        {page > 1 && (
          <Link className="button secondary" href={link(page - 1)}>
            Sebelumnya
          </Link>
        )}
        {page * 25 < count && (
          <Link className="button secondary" href={link(page + 1)}>
            Berikutnya
          </Link>
        )}
      </div>
    </nav>
  );
}
