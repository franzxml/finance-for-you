import { formatMessage, messages } from "../../lib/i18n";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CircleAlert,
  Layers3,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { PageHeading } from "../../components/page-heading";
import { RetryButton } from "../../components/retry-button";
import { formatMoney } from "../../lib/money";
import { displayDate, periodRange } from "../../lib/dates";
import { readSnapshot, type SearchParams } from "./repository";
import type { Snapshot } from "./types";
import { TransactionButton, WalletButton } from "./forms";
import { walletLabels } from "./labels";
import { DistributionChart, FlowChart } from "./chart-loader";
import { Filters, Pagination } from "./filters";
import { DashboardActions } from "./dashboard-actions";
import { WalletPage } from "./wallet-page";
import { CategoryPage } from "./category-page";
import { TransactionList } from "./transaction-list";

export type Section = "dashboard" | "kantong" | "transaksi" | "kategori";

const sectionTitles: Record<Section, string> = {
  dashboard: "Dashboard",
  kantong: messages.wallets,
  transaksi: messages.transactions,
  kategori: messages.categories,
};

export async function FinanceScreen({
  section,
  params,
}: {
  section: Section;
  params: SearchParams;
}) {
  let data: Snapshot;
  try {
    data = await readSnapshot(params);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const filterProblem =
      /^(Filter tidak valid|Rentang tanggal|Tanggal acuan)/.test(message);
    return (
      <>
        <PageHeading title={sectionTitles[section]} />
        <section className="panel state-panel">
          <CircleAlert size={25} aria-hidden="true" />
          <h2>
            {filterProblem
              ? messages.checkTheFilters
              : messages.couldNotLoadFinancialData}
          </h2>
          <p>
            {filterProblem
              ? message.startsWith(messages.invalidFilters)
                ? messages.theFiltersInThisLink
                : message
              : messages.reloadThePageToTry}
          </p>
          {filterProblem ? (
            <Link
              className="button secondary"
              href={section === "dashboard" ? "/" : "/" + section}
            >
              {messages.clearFilters}
            </Link>
          ) : (
            <RetryButton />
          )}
        </section>
      </>
    );
  }

  if (section === "kantong") {
    const monthStart = periodRange(
      "month",
      undefined,
      undefined,
      undefined,
      data.timezone,
    ).from.toISOString();
    return (
      <WalletPage
        wallets={data.wallets}
        categories={data.categories}
        timezone={data.timezone}
        totalBalance={data.totalBalance}
        monthGrowth={
          data.wallets.filter((wallet) => wallet.createdAt >= monthStart).length
        }
      />
    );
  }
  if (section === "kategori")
    return <CategoryPage categories={data.categories} />;

  const { wallets, categories, timezone, period, range } = data;
  const walletId = Array.isArray(params.wallet)
    ? params.wallet[0]
    : params.wallet;
  const activeWallet = wallets.find((wallet) => wallet.id === walletId);
  const activeWallets = wallets.filter((wallet) => !wallet.archivedAt);
  const entry = activeWallets.length ? (
    <TransactionButton
      wallets={wallets}
      categories={categories}
      timezone={timezone}
      walletId={activeWallet?.archivedAt ? undefined : activeWallet?.id}
    />
  ) : wallets.length ? (
    <Link className="button primary" href="/kantong">
      {messages.restoreAWallet} <ArrowRight size={18} aria-hidden="true" />
    </Link>
  ) : (
    <WalletButton timezone={timezone} />
  );
  const filters = { wallets, categories, period, range };
  const filtered = [
    "period",
    "anchor",
    "start",
    "end",
    "wallet",
    "category",
    "kind",
    "q",
  ].some((key) =>
    Array.isArray(params[key]) ? !!params[key][0] : !!params[key],
  );

  if (section === "dashboard") {
    const history = new URLSearchParams({ period });
    if (period === "custom") {
      history.set("start", range.start);
      history.set("end", range.end);
    } else {
      history.set("anchor", range.anchor);
    }
    for (const key of ["wallet", "category", "kind", "q"]) {
      const value = params[key];
      const first = Array.isArray(value) ? value[0] : value;
      if (first) history.set(key, first);
    }
    return (
      <>
        <PageHeading title={sectionTitles.dashboard}>
          <DashboardActions />
          {entry}
        </PageHeading>
        <section className="balance-hero" aria-labelledby="balance-title">
          <div>
            <h2 id="balance-title">
              <Wallet size={19} aria-hidden="true" /> {messages.currentBalance}
            </h2>
            <strong className="balance-value">
              {formatMoney(data.totalBalance)}
            </strong>
            <p>
              {formatMessage(messages.walletCount, { count: wallets.length })}
              {wallets.length > activeWallets.length &&
                formatMessage(messages.archivedWalletsSummary, {
                  count: wallets.length - activeWallets.length,
                })}
            </p>
          </div>
          <Link href="/kantong" className="balance-link">
            {messages.viewWallets} <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </section>
        <section className="panel activity-panel">
          <div className="panel-heading">
            <h2 id="recent-title" tabIndex={-1}>
              {messages.recentTransactions}
            </h2>
            <Link
              className="text-link"
              href={"/transaksi?" + history}
              aria-label={messages.viewAllTransactions}
            >
              {messages.viewAll} <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="activity-filters">
            <Filters data={filters} key={JSON.stringify(params)} />
          </div>
          <TransactionList
            data={{
              wallets,
              categories,
              timezone,
              transactions: data.transactions.slice(0, 3),
            }}
            focusId="recent-title"
            filtered={filtered}
          />
        </section>
        <div className="charts-grid">
          <CashFlow data={data} />
          <section className="panel chart-panel">
            <div className="panel-heading">
              <div>
                <h2>{messages.balanceBreakdown2}</h2>
                <p>{messages.currentBalances}</p>
              </div>
              <Layers3 className="section-icon" size={22} aria-hidden="true" />
            </div>
            {data.totalBalance === "0" ? (
              <p className="chart-empty">{messages.thereAreNoBalancesTo}</p>
            ) : (
              <DistributionChart wallets={wallets} total={data.totalBalance} />
            )}
          </section>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeading title={sectionTitles.transaksi}>{entry}</PageHeading>
      {activeWallet && (
        <section className="panel selected-wallet">
          <span className="kind-icon neutral">
            <Wallet size={21} aria-hidden="true" />
          </span>
          <div>
            <h2>{activeWallet.name}</h2>
            <p>
              {walletLabels[activeWallet.kind]}
              {activeWallet.archivedAt ? messages.archivedSuffix : ""}
            </p>
            <p>
              {messages.openingBalance}{" "}
              {formatMoney(activeWallet.openingBalance)} ·{" "}
              {displayDate(activeWallet.openedAt, timezone)}
            </p>
          </div>
          <strong>{formatMoney(activeWallet.balance)}</strong>
        </section>
      )}
      <section className="panel activity-panel">
        <div className="activity-filters">
          <Filters key={JSON.stringify(params)} data={filters} detailed />
        </div>
        <div className="ledger-results">
          <h2 id="ledger-title" tabIndex={-1}>
            {formatMessage(messages.transactionCount, { count: data.count })}
          </h2>
          <dl className="ledger-totals">
            <div>
              <dt>{messages.income}</dt>
              <dd className="income">{formatMoney(data.income)}</dd>
            </div>
            <div>
              <dt>{messages.expenses}</dt>
              <dd className="expense">{formatMoney(data.expense)}</dd>
            </div>
          </dl>
        </div>
        <TransactionList
          data={data}
          focusId="ledger-title"
          filtered={filtered}
        />
        <Pagination count={data.count} page={data.page} />
      </section>
    </>
  );
}

function CashFlow({ data }: { data: Snapshot }) {
  const metrics = [
    {
      label: messages.income,
      value: data.income,
      kind: "income",
      icon: ArrowDownLeft,
    },
    {
      label: messages.expenses,
      value: data.expense,
      kind: "expense",
      icon: ArrowUpRight,
    },
    {
      label: messages.netCashFlow,
      value: data.net,
      kind: "neutral",
      icon: TrendingUp,
    },
  ];
  return (
    <section className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <h2>{messages.cashFlow}</h2>
          <p>{messages.selectedPeriod}</p>
        </div>
      </div>
      <dl className="cash-metrics">
        {metrics.map(({ label, value, kind, icon: Icon }) => (
          <div key={label}>
            <dt>
              <Icon size={16} aria-hidden="true" /> {label}
            </dt>
            <dd className={kind}>{formatMoney(value)}</dd>
          </div>
        ))}
      </dl>
      {data.income !== "0" || data.expense !== "0" ? (
        <>
          <div className="chart-key" aria-hidden="true">
            <span>
              <i /> {messages.income}
            </span>
            <span>
              <i /> {messages.expenses}
            </span>
          </div>
          <FlowChart points={data.trend} />
          <details className="chart-data">
            <summary>{messages.viewCashFlowData}</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">{messages.time}</th>
                  <th scope="col">{messages.income}</th>
                  <th scope="col">{messages.expenses}</th>
                </tr>
              </thead>
              <tbody>
                {data.trend.map((point, index) => (
                  <tr key={index}>
                    <th scope="row">{point.label}</th>
                    <td>{formatMoney(point.income)}</td>
                    <td>{formatMoney(point.expense)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      ) : (
        <p className="chart-empty">{messages.thereIsNoCashFlow}</p>
      )}
    </section>
  );
}
