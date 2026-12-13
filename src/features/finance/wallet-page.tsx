"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowLeftRight,
  ArrowRight,
  Ellipsis,
  Pencil,
  RotateCcw,
  Wallet,
} from "lucide-react";
import { ActionMenu } from "../../components/action-menu";
import { PageHeading } from "../../components/page-heading";
import { formatMoney } from "../../lib/money";
import { AppearanceIcon, walletAppearance } from "./appearance-ui";
import { ArchiveButton, TransactionButton, WalletButton } from "./forms";
import { walletLabels } from "./labels";
import type { CategoryView, WalletView } from "./types";
import { WalletLogoImage, walletLogoUrl } from "./wallet-logo-image";

const filters = [
  { key: "all", label: "Semua" },
  { key: "active", label: "Aktif" },
  { key: "archived", label: "Arsip" },
] as const;
const sortOptions = {
  newest: "Terbaru",
  name: "Nama A–Z",
  balance: "Saldo tertinggi",
};
const collator = new Intl.Collator("id-ID");

type WalletContext = {
  wallets: WalletView[];
  categories: CategoryView[];
  timezone: string;
};

function newestFirst(a: WalletView, b: WalletView) {
  return b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id);
}

export function WalletPage({
  wallets,
  categories,
  timezone,
  totalBalance,
  monthGrowth,
}: WalletContext & {
  totalBalance: string;
  monthGrowth: number;
}) {
  const [filter, setFilter] = useState<(typeof filters)[number]["key"]>("all");
  const [sort, setSort] = useState<keyof typeof sortOptions>("newest");
  const sortId = useId();
  const activeCount = wallets.filter((wallet) => !wallet.archivedAt).length;
  const shown = wallets
    .filter(
      (wallet) =>
        filter === "all" ||
        (filter === "archived" ? !!wallet.archivedAt : !wallet.archivedAt),
    )
    .sort((a, b) => {
      if (sort === "name")
        return collator.compare(a.name, b.name) || newestFirst(a, b);
      if (sort === "balance") {
        const delta = BigInt(b.balance) - BigInt(a.balance);
        return delta === 0n ? newestFirst(a, b) : delta > 0n ? 1 : -1;
      }
      return newestFirst(a, b);
    });

  return (
    <>
      <PageHeading title="Kantong">
        <WalletButton timezone={timezone} />
      </PageHeading>
      <section className="balance-hero" aria-labelledby="wallet-balance-title">
        <div>
          <h2 id="wallet-balance-title">
            <Wallet size={19} aria-hidden="true" /> Saldo seluruh kantong
          </h2>
          <strong className="balance-value">{formatMoney(totalBalance)}</strong>
        </div>
        <p>
          {activeCount} aktif · {wallets.length - activeCount} arsip
          {monthGrowth > 0 && ` · ${monthGrowth} dibuat bulan ini`}
        </p>
      </section>
      {wallets.length > 0 && (
        <div className="wallet-toolbar">
          <div className="segmented" role="group" aria-label="Status kantong">
            {filters.map(({ key, label }) => (
              <button
                type="button"
                key={key}
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="wallet-sort">
            <label htmlFor={sortId}>
              Urutkan<span className="sr-only"> kantong</span>
            </label>
            <select
              id={sortId}
              value={sort}
              onChange={(event) =>
                setSort(event.target.value as keyof typeof sortOptions)
              }
            >
              {Object.entries(sortOptions).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      {shown.length > 0 ? (
        <div className="wallet-grid">
          {shown.map((wallet) => (
            <WalletCard
              key={wallet.id}
              wallet={wallet}
              wallets={wallets}
              categories={categories}
              timezone={timezone}
            />
          ))}
        </div>
      ) : (
        <p className="panel empty-state" role="status">
          {filter === "archived"
            ? "Belum ada kantong arsip."
            : filter === "active"
              ? "Belum ada kantong aktif. Buka Arsip untuk memulihkan kantong."
              : "Buat kantong pertama untuk mulai mencatat transaksi."}
        </p>
      )}
    </>
  );
}

function WalletCard({
  wallet,
  wallets,
  categories,
  timezone,
}: WalletContext & { wallet: WalletView }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const defaults = walletAppearance[wallet.kind];
  const target = wallet.targetBalance ? BigInt(wallet.targetBalance) : null;
  const balance = BigInt(wallet.balance);
  const progress = target
    ? balance >= target
      ? 100
      : Number((balance * 100n + target / 2n) / target)
    : null;

  return (
    <article
      className="panel wallet-card"
      data-finance-color={wallet.color ?? defaults.color}
    >
      <div className="wallet-card-top">
        <span className="item-icon wallet-icon">
          <WalletLogoImage
            src={walletLogoUrl(wallet)}
            fallback={
              <AppearanceIcon name={wallet.icon ?? defaults.icon} size={24} />
            }
          />
        </span>
        <div className="wallet-name">
          <h2>{wallet.name}</h2>
          <p>
            {walletLabels[wallet.kind]}
            {wallet.archivedAt && <span className="archive-label">Arsip</span>}
          </p>
        </div>
        <ActionMenu
          label={`Aksi kantong ${wallet.name}`}
          buttonClass="icon-button"
          trigger={<Ellipsis size={20} aria-hidden="true" />}
          triggerRef={trigger}
        >
          <WalletButton
            wallet={wallet}
            timezone={timezone}
            returnFocus={trigger}
            trigger={
              <button type="button" className="action-menu-item">
                <Pencil size={17} aria-hidden="true" /> Ubah kantong
              </button>
            }
          />
          {!wallet.archivedAt && (
            <TransactionButton
              wallets={wallets}
              categories={categories}
              timezone={timezone}
              kind="transfer"
              walletId={wallet.id}
              returnFocus={trigger}
              trigger={
                <button type="button" className="action-menu-item">
                  <ArrowLeftRight size={17} aria-hidden="true" /> Transfer
                </button>
              }
            />
          )}
          <ArchiveButton
            item={wallet}
            entity="wallet"
            returnFocus={trigger}
            focusId="page-title"
            trigger={
              <button type="button" className="action-menu-item">
                {wallet.archivedAt ? (
                  <>
                    <RotateCcw size={17} aria-hidden="true" /> Pulihkan
                  </>
                ) : (
                  <>
                    <Archive size={17} aria-hidden="true" /> Arsipkan
                  </>
                )}
              </button>
            }
          />
        </ActionMenu>
      </div>
      <strong className="wallet-balance">{formatMoney(wallet.balance)}</strong>
      {progress !== null && wallet.targetBalance && (
        <div className="wallet-progress">
          <div>
            <span>Target {formatMoney(wallet.targetBalance)}</span>
            <strong>{progress}%</strong>
          </div>
          <progress
            aria-label={`Progres target ${wallet.name}`}
            max={100}
            value={progress}
          />
        </div>
      )}
      {wallet.note && <p className="wallet-note">{wallet.note}</p>}
      <Link
        className="text-link wallet-history"
        href={`/transaksi?wallet=${wallet.id}`}
        aria-label={`Lihat riwayat ${wallet.name}`}
      >
        Lihat riwayat <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </article>
  );
}
