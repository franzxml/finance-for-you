import { formatMessage, messages } from "../../lib/i18n";
import type { Section } from "./screen";

function Bar({ className = "" }: { className?: string }) {
  return <span className={"skeleton " + className} />;
}

export function ChartLoading({ kind }: { kind: "flow" | "distribution" }) {
  return (
    <div
      className={
        kind === "flow"
          ? "chart-placeholder"
          : "chart-placeholder donut-placeholder"
      }
      role="status"
    >
      <span className="sr-only">
        {kind === "flow"
          ? messages.loadingCashFlowChart
          : messages.loadingBalanceBreakdown}
      </span>
      <Bar />
    </div>
  );
}

function Rows({ length }: { length: number }) {
  return (
    <div className="skeleton-rows">
      {Array.from({ length }, (_, index) => (
        <div className="skeleton-row" key={index}>
          <Bar className="skeleton-icon" />
          <Bar />
          <Bar />
        </div>
      ))}
    </div>
  );
}

const labels: Record<Section, string> = {
  dashboard: "Dashboard",
  kantong: messages.wallets,
  transaksi: messages.transactions,
  kategori: messages.categories,
};

export function FinanceLoading({ section }: { section: Section }) {
  const dashboard = section === "dashboard";
  return (
    <div className="loading-page" role="status">
      <span className="sr-only">
        {formatMessage(messages.loadingPage, { page: labels[section] })}
      </span>
      <div className="loading-layout" aria-hidden="true">
        <div className="page-heading">
          <Bar className="skeleton-page-title" />
          {section !== "kategori" && <Bar className="skeleton-control" />}
        </div>
        {(dashboard || section === "kantong") && (
          <div className="balance-hero loading-balance">
            <div>
              <Bar className="skeleton-line" />
              <Bar className="skeleton-value" />
            </div>
          </div>
        )}
        {(dashboard || section === "transaksi") && (
          <div className="panel">
            <div className="panel-heading">
              <Bar className="skeleton-line" />
            </div>
            <div className="activity-filters">
              <Bar className="skeleton-control" />
            </div>
            <Rows length={dashboard ? 3 : 5} />
          </div>
        )}
        {dashboard && (
          <div className="charts-grid">
            <div className="panel chart-panel">
              <Bar className="skeleton-line" />
              <ChartLoading kind="flow" />
            </div>
            <div className="panel chart-panel">
              <Bar className="skeleton-line" />
              <ChartLoading kind="distribution" />
            </div>
          </div>
        )}
        {section === "kantong" && (
          <div className="wallet-grid">
            {[0, 1, 2].map((id) => (
              <div className="panel wallet-card" key={id}>
                <Bar className="skeleton-line" />
                <Bar className="skeleton-value" />
                <Bar />
              </div>
            ))}
          </div>
        )}
        {section === "kategori" && (
          <div className="category-grid">
            {[0, 1].map((id) => (
              <div className="panel" key={id}>
                <div className="panel-heading">
                  <Bar className="skeleton-line" />
                </div>
                <Rows length={4} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
