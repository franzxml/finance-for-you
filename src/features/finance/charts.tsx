"use client";

import { formatMessage, locale, messages } from "../../lib/i18n";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney, percent } from "../../lib/money";
import type { TrendPoint, WalletView } from "./types";

const distributionColors = [
  "var(--accent)",
  "var(--chart-gold)",
  "var(--info)",
  "var(--slate)",
  "var(--chart-teal)",
];
const compact = (v: number) =>
  new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(v);
export function FlowChart({ points }: { points: TrendPoint[] }) {
  const rows = points.map((p) => ({
    ...p,
    pemasukan: Number(p.income),
    pengeluaran: Number(p.expense),
  }));
  return (
    <div
      className="flow-chart"
      role="img"
      aria-label={messages.incomeAndExpenseTrendsFor}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart
          data={rows}
          accessibilityLayer={false}
          margin={{ top: 20, right: 12, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id="income-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.2} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="expense-fill" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor="var(--chart-gold)"
                stopOpacity={0.2}
              />
              <stop
                offset="100%"
                stopColor="var(--chart-gold)"
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 5"
            vertical={false}
            stroke="var(--border)"
          />
          <XAxis
            dataKey="label"
            ticks={rows
              .filter(
                (_, i) =>
                  (i + 1) % Math.max(1, Math.ceil(rows.length / 10)) === 0 ||
                  i === rows.length - 1,
              )
              .map((row) => row.label)}
            axisLine={false}
            tickLine={false}
            minTickGap={28}
            tick={{ fill: "var(--muted)", fontSize: "var(--font-ui)" }}
            dy={10}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tickFormatter={compact}
            tick={{ fill: "var(--muted)", fontSize: "var(--font-ui)" }}
            width={70}
          />
          <Tooltip
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="chart-tooltip">
                  <strong>{label}</strong>
                  {payload.map((item) => {
                    const row = item.payload as TrendPoint;
                    return (
                      <span key={item.dataKey as string}>
                        <i style={{ background: item.color }} />
                        {item.dataKey === "pemasukan"
                          ? messages.income
                          : messages.expenses}
                        <b>
                          {formatMoney(
                            item.dataKey === "pemasukan"
                              ? row.income
                              : row.expense,
                          )}
                        </b>
                      </span>
                    );
                  })}
                </div>
              ) : null
            }
          />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey="pemasukan"
            stroke="var(--accent)"
            strokeWidth={2.5}
            fill="url(#income-fill)"
          />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey="pengeluaran"
            stroke="var(--chart-gold)"
            strokeWidth={2.5}
            strokeDasharray="6 4"
            fill="url(#expense-fill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function DistributionChart({
  wallets,
  total,
}: {
  wallets: WalletView[];
  total: string;
}) {
  const sorted = wallets
    .filter((w) => BigInt(w.balance) > 0n)
    .sort((a, b) => {
      const delta = BigInt(b.balance) - BigInt(a.balance);
      return delta > 0n ? 1 : delta < 0n ? -1 : 0;
    });
  const groups = sorted
    .slice(0, 4)
    .map((w) => ({ id: w.id, name: w.name, amount: w.balance }));
  if (sorted.length > 4)
    groups.push({
      id: "other",
      name: messages.otherWallets,
      amount: sorted
        .slice(4)
        .reduce((s, w) => s + BigInt(w.balance), 0n)
        .toString(),
    });
  const rows = groups.map((w) => ({ ...w, value: Number(w.amount) }));
  return (
    <div className="distribution-content">
      <div
        className="donut-wrap"
        role="img"
        aria-label={formatMessage(messages.balanceBreakdownWalletCount, {
          count: sorted.length,
        })}
      >
        {rows.length ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <PieChart>
              <Pie
                isAnimationActive={false}
                data={rows}
                dataKey="value"
                nameKey="name"
                innerRadius="72%"
                outerRadius="96%"
                paddingAngle={rows.length > 1 ? 3 : 0}
                cornerRadius={4}
                startAngle={0}
                endAngle={360}
                stroke="none"
              >
                {rows.map((row, i) => (
                  <Cell key={row.id} fill={distributionColors[i]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(_, name, item) => [
                  formatMoney((item.payload as { amount: string }).amount),
                  String(name),
                ]}
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  color: "var(--text)",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="empty-donut" />
        )}
        <div className="donut-center">
          <span>{messages.distributedAcross}</span>
          <strong>{sorted.length}</strong>
          <span>
            {(sorted.length === 1
              ? messages.wallet
              : messages.wallets
            ).toLowerCase()}
          </span>
        </div>
      </div>
      <ul
        role="list"
        aria-label={messages.balanceBreakdown}
        className="distribution-legend"
      >
        {groups.map((row, i) => (
          <li key={row.id}>
            <span className="legend-name">
              <i
                aria-hidden="true"
                style={{ background: distributionColors[i] }}
              />
              {row.name}
            </span>
            <strong>
              {percent(row.amount, total).toLocaleString(locale, {
                maximumFractionDigits: 1,
              })}
              %
            </strong>
            <small>{formatMoney(row.amount)}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
