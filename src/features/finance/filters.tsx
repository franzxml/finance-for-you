"use client";

import { formatMessage, locale, messages } from "../../lib/i18n";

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

const calendarFormat = new Intl.DateTimeFormat(locale, {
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
            <label htmlFor={searchId}>{messages.searchTransactions}</label>
            <span className="search-input">
              <Search size={18} aria-hidden="true" />
              <input
                id={searchId}
                type="search"
                name="q"
                placeholder={messages.noteWalletOrCategory}
                maxLength={200}
                defaultValue={params.get("q") ?? ""}
              />
            </span>
          </div>
          <button className="button secondary" type="submit">
            {messages.search}
          </button>
        </div>
      )}
      <div className="filter-tools">
        <details className="filter-disclosure">
          <summary
            aria-label={
              detailed
                ? undefined
                : formatMessage(messages.filterPeriodLabel, { period: range })
            }
          >
            {detailed ? (
              <SlidersHorizontal size={17} aria-hidden="true" />
            ) : (
              <CalendarDays size={17} aria-hidden="true" />
            )}
            <span>
              {detailed ? (
                <>
                  {messages.filter}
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
              <Field label={messages.period}>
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
                  <Field label={messages.startDate}>
                    <input
                      name="start"
                      type="date"
                      defaultValue={data.range.start}
                      required
                    />
                  </Field>
                  <Field label={messages.endDate}>
                    <input
                      name="end"
                      type="date"
                      defaultValue={data.range.end}
                      required
                    />
                  </Field>
                </>
              ) : (
                <Field label={messages.referenceDate}>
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
                <Field label={messages.wallet}>
                  <select
                    name="wallet"
                    defaultValue={params.get("wallet") ?? ""}
                  >
                    <option value="">{messages.allWallets}</option>
                    {data.wallets.map((wallet) => (
                      <option key={wallet.id} value={wallet.id}>
                        {wallet.name}
                        {wallet.archivedAt
                          ? messages.archivedParenthetical
                          : ""}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={messages.transactionType}>
                  <select name="kind" defaultValue={params.get("kind") ?? ""}>
                    <option value="">{messages.allTypes}</option>
                    <option value="income">{messages.income}</option>
                    <option value="expense">{messages.expenseType}</option>
                    <option value="transfer">Transfer</option>
                  </select>
                </Field>
                <Field label={messages.category}>
                  <select
                    name="category"
                    defaultValue={params.get("category") ?? ""}
                  >
                    <option value="">{messages.allCategories}</option>
                    {data.categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name} ·{" "}
                        {category.kind === "income"
                          ? messages.income
                          : messages.expenses}
                        {category.archivedAt
                          ? messages.archivedParenthetical
                          : ""}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
            <button className="button primary" type="submit">
              {messages.applyFilters}
            </button>
          </div>
        </details>
        {detailed && <span className="filter-range">{range}</span>}
        {applied && (
          <Link className="text-link" href={pathname}>
            {messages.clearFilters}
          </Link>
        )}
      </div>
      {detailed && detailCount > 0 && (
        <ul className="applied-filters" aria-label={messages.activeFilters}>
          {params.get("wallet") && (
            <li>
              {messages.walletFilterLabel}{" "}
              {data.wallets.find((wallet) => wallet.id === params.get("wallet"))
                ?.name ?? messages.notFound}
            </li>
          )}
          {params.get("kind") && (
            <li>
              {params.get("kind") === "income"
                ? messages.income
                : params.get("kind") === "expense"
                  ? messages.expenses
                  : "Transfer"}
            </li>
          )}
          {params.get("category") && (
            <li>
              {messages.categoryFilterLabel}{" "}
              {data.categories.find(
                (category) => category.id === params.get("category"),
              )?.name ?? messages.notFound}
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
    <nav aria-label={messages.transactionPages} className="pagination">
      <span>
        {formatMessage(messages.transactionPageRange, {
          start: (page - 1) * 25 + 1,
          end: Math.min(page * 25, count),
          total: count,
        })}
      </span>
      <div>
        {page > 1 && (
          <Link className="button secondary" href={link(page - 1)}>
            {messages.previous}
          </Link>
        )}
        {page * 25 < count && (
          <Link className="button secondary" href={link(page + 1)}>
            {messages.next}
          </Link>
        )}
      </div>
    </nav>
  );
}
