import { formatMessage, messages } from "../../lib/i18n";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ReceiptText,
} from "lucide-react";
import { displayDate } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { kindLabels } from "./labels";
import { TransactionActions } from "./transaction-actions";
import type { Snapshot } from "./types";

type TransactionData = Pick<
  Snapshot,
  "transactions" | "wallets" | "categories" | "timezone"
>;
const kindIcons = {
  income: ArrowDownLeft,
  expense: ArrowUpRight,
  transfer: ArrowLeftRight,
};

export function TransactionList({
  data,
  focusId,
  filtered,
}: {
  data: TransactionData;
  focusId: string;
  filtered: boolean;
}) {
  const walletNames = new Map(data.wallets.map(({ id, name }) => [id, name]));
  const categoryNames = new Map(
    data.categories.map(({ id, name }) => [id, name]),
  );
  if (!data.transactions.length) {
    const hasActiveWallet = data.wallets.some((wallet) => !wallet.archivedAt);
    return (
      <div className="empty-state">
        <ReceiptText size={23} aria-hidden="true" />
        <p>
          {hasActiveWallet
            ? filtered
              ? messages.noTransactionsMatchTheFilters
              : messages.thereAreNoTransactionsFor
            : data.wallets.length
              ? messages.restoreAWalletToRecord
              : messages.createAWalletToStart}
        </p>
      </div>
    );
  }
  return (
    <>
      <div className="transaction-columns" aria-hidden="true">
        <span>{messages.transactions}</span>
        <span>{messages.categoryAndWallet}</span>
        <span>{messages.date}</span>
        <span>{messages.amount}</span>
        <span />
      </div>
      <ul role="list" className="transaction-list">
        {data.transactions.map((transaction) => {
          const {
            id,
            kind,
            note,
            categoryId,
            sourceId,
            destinationId,
            amount,
            feeAmount,
            feeCategoryId,
            occurredAt,
          } = transaction;
          const Icon = kindIcons[kind];
          const category = categoryId
            ? categoryNames.get(categoryId)
            : undefined;
          const source = sourceId ? walletNames.get(sourceId) : undefined;
          const destination = destinationId
            ? walletNames.get(destinationId)
            : undefined;
          const title = note || category || kindLabels[kind];
          const date = displayDate(occurredAt, data.timezone);
          const money = formatMoney(amount);
          return (
            <li className="transaction-row" key={id}>
              <div className="transaction-title">
                <span className={`kind-icon ${kind}`}>
                  <Icon size={19} aria-hidden="true" />
                </span>
                <div>
                  <strong>{title}</strong>
                  {title !== kindLabels[kind] && (
                    <small>{kindLabels[kind]}</small>
                  )}
                </div>
              </div>
              <div className="transaction-route">
                {category && category !== title && (
                  <strong>
                    <span className="sr-only">{messages.category} </span>
                    {category}
                  </strong>
                )}
                <small>
                  <span className="sr-only">{messages.wallet} </span>
                  {source ?? destination}
                  {kind === "transfer" && (
                    <>
                      {" "}
                      <span aria-hidden="true">→</span>
                      <span className="sr-only">{messages.to}</span>{" "}
                      {destination}
                    </>
                  )}
                </small>
                {feeAmount !== "0" && (
                  <small>
                    {messages.fee} {formatMoney(feeAmount)}
                    {feeCategoryId &&
                      ` · ${categoryNames.get(feeCategoryId) ?? ""}`}
                  </small>
                )}
              </div>
              <time className="transaction-date" dateTime={occurredAt}>
                {date}
              </time>
              <strong className={`transaction-amount ${kind}`}>
                {kind === "income" ? "+ " : kind === "expense" ? "− " : ""}
                {money}
              </strong>
              <div className="transaction-row-actions">
                <TransactionActions
                  transaction={transaction}
                  wallets={data.wallets}
                  categories={data.categories}
                  timezone={data.timezone}
                  label={formatMessage(messages.transactionActions, {
                    title: title.slice(0, 60),
                    amount: money,
                    date: date,
                  })}
                  focusId={focusId}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
