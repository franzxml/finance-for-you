"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
  type RefObject,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ImageIcon,
  LoaderCircle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Field } from "../../components/field";
import { Modal } from "../../components/modal";
import { useNotice } from "../../components/providers";
import { localInput } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import type {
  ActionResult,
  CategoryView,
  TransactionView,
  WalletView,
} from "./types";
import {
  categoryAction,
  categoryArchiveAction,
  transactionAction,
  transactionDeleteAction,
  walletAction,
  walletArchiveAction,
} from "./actions";
import { walletLabels, kindLabels } from "./labels";
import { AppearancePicker } from "./appearance-picker";
import {
  walletLogoFormatError,
  walletLogoSizeError,
  walletLogoTypes,
  walletLogoUploadLimit,
} from "./wallet-logo";
import { WalletLogoImage, walletLogoUrl } from "./wallet-logo-image";

function useFinanceDialog(successMessage: string, focusId?: string) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const working = useRef(false);
  const notify = useNotice();
  const router = useRouter();

  function onOpenChange(next: boolean) {
    if (working.current) return;
    if (next) setResult(null);
    setOpen(next);
  }

  function submit(run: () => Promise<ActionResult>) {
    if (working.current) return;
    working.current = true;
    setResult(null);
    start(async () => {
      try {
        const response = await run();
        setResult(response);
        if (response.ok) {
          setOpen(false);
          notify(successMessage);
          router.refresh();
        }
      } catch {
        setResult({
          ok: false,
          message: "Koneksi terputus. Periksa riwayat sebelum mencoba kembali.",
        });
      } finally {
        working.current = false;
      }
    });
  }

  return {
    modal: {
      open,
      onOpenChange,
      pending,
      focusAfterSuccess: result?.ok ? focusId : undefined,
    },
    form: {
      pending,
      result,
      submit,
      cancel: () => onOpenChange(false),
      clearResult: () => setResult(null),
    },
  };
}

type Submission = ReturnType<typeof useFinanceDialog>["form"];

function FormResult({
  value,
  pending,
}: {
  value: ActionResult | null;
  pending: boolean;
}) {
  const message = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const summary = message.current;
    if (!value || value.ok || pending || !summary) return;
    const field = summary
      .closest("form")
      ?.querySelector<HTMLElement>("[aria-invalid='true']");
    if (!field) {
      summary.focus();
      return;
    }
    const disclosure = field.closest("details");
    if (disclosure) disclosure.open = true;
    field.focus();
  }, [value, pending]);

  return value && !value.ok ? (
    <p className="form-error" ref={message} tabIndex={-1}>
      {Object.values(value.fields ?? {}).includes(value.message)
        ? "Periksa kembali isian Anda."
        : value.message}
    </p>
  ) : null;
}

function FormFooter({
  pending,
  cancel,
  label,
  blocked,
  danger,
}: Pick<Submission, "pending" | "cancel"> & {
  label: string;
  blocked?: boolean;
  danger?: boolean;
}) {
  return (
    <div className="form-footer">
      <button
        type="button"
        className="button secondary"
        data-cancel
        disabled={pending}
        onClick={cancel}
      >
        Batal
      </button>
      <button
        className={danger ? "button danger" : "button primary"}
        disabled={pending || blocked}
        type="submit"
      >
        {pending && (
          <LoaderCircle size={17} className="spin" aria-hidden="true" />
        )}
        {pending ? "Menyimpan…" : label}
      </button>
    </div>
  );
}

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

type DialogTrigger = {
  trigger?: ReactNode;
  returnFocus?: RefObject<HTMLButtonElement | null>;
};

export function WalletButton({
  timezone,
  wallet,
  trigger,
  returnFocus,
}: DialogTrigger & {
  timezone: string;
  wallet?: WalletView;
}) {
  const { modal, form } = useFinanceDialog(
    wallet ? "Perubahan kantong disimpan." : "Kantong berhasil dibuat.",
    wallet ? undefined : "page-title",
  );
  return (
    <Modal
      {...modal}
      title={wallet ? "Ubah kantong" : "Tambah kantong"}
      returnFocus={returnFocus}
      trigger={
        trigger ?? (
          <button className="button primary" type="button">
            <Plus size={18} aria-hidden="true" /> Tambah kantong
          </button>
        )
      }
    >
      <WalletForm timezone={timezone} wallet={wallet} submission={form} />
    </Modal>
  );
}

function WalletForm({
  timezone,
  wallet,
  submission,
}: {
  timezone: string;
  wallet?: WalletView;
  submission: Submission;
}) {
  const { pending, result, submit, cancel, clearResult } = submission;
  const [logo, setLogo] = useState<{ file: File; url: string } | null>();
  const [logoError, setLogoError] = useState<string>();
  const logoField = useId();
  const logoInput = useRef<HTMLInputElement>(null);
  const previewUrl = logo?.url;
  const visibleLogo =
    logo === null ? undefined : (previewUrl ?? walletLogoUrl(wallet));
  const logoFieldError = logoError ?? result?.fields?.logo;
  const fields = result?.fields;
  const now = localInput(new Date(), timezone);

  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function resetLogoChoice(remove: boolean) {
    clearResult();
    setLogoError(undefined);
    setLogo(remove && wallet?.hasLogo ? null : undefined);
    if (logoInput.current) logoInput.current.value = "";
  }

  return (
    <form
      aria-busy={pending}
      onInvalidCapture={(event) => {
        if (event.target instanceof HTMLElement) {
          const disclosure = event.target.closest("details");
          if (disclosure) disclosure.open = true;
        }
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (logoError) return;
        const data = new FormData(event.currentTarget);
        data.delete("logo");
        if (logo) data.set("logo", logo.file);
        if (logo === null) data.set("logo", "remove");
        if (wallet) {
          data.set("id", wallet.id);
          data.set("version", String(wallet.version));
        }
        submit(() => walletAction(data, !!wallet));
      }}
    >
      <FormResult value={result} pending={pending} />
      <fieldset disabled={pending} className="form-fields">
        <div className="form-grid">
          <Field label="Nama kantong" error={fields?.name}>
            <input
              name="name"
              required
              maxLength={80}
              defaultValue={wallet?.name}
              placeholder="Contoh Dana Darurat"
              autoComplete="off"
            />
          </Field>
          <Field label="Jenis kantong" error={fields?.kind}>
            <select name="kind" defaultValue={wallet?.kind ?? "bank"}>
              {Object.entries(walletLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {wallet ? (
          <p className="form-note">
            Saldo awal tercatat {formatMoney(wallet.openingBalance)}.
          </p>
        ) : (
          <div className="form-grid">
            <Field
              label="Saldo awal"
              error={fields?.openingBalance}
              prefix="Rp"
              help="Rupiah utuh tanpa pemisah."
            >
              <input
                name="openingBalance"
                inputMode="numeric"
                pattern="[0-9]+"
                required
                defaultValue="0"
                maxLength={20}
              />
            </Field>
            <Field
              label="Waktu saldo awal"
              error={fields?.openedAt}
              help={timezone}
            >
              <input
                name="openedAt"
                type="datetime-local"
                required
                defaultValue={now}
                max={now}
              />
            </Field>
          </div>
        )}
        <details className="form-options">
          <summary>Target, tampilan, dan catatan</summary>
          <div className="form-fields">
            <Field
              label="Target saldo (opsional)"
              error={fields?.targetBalance}
              prefix="Rp"
            >
              <input
                name="targetBalance"
                inputMode="numeric"
                pattern="[0-9]+"
                maxLength={20}
                defaultValue={wallet?.targetBalance ?? ""}
              />
            </Field>
            <AppearancePicker
              entity="wallet"
              initialIcon={wallet?.icon}
              initialColor={wallet?.color}
              error={fields?.icon ?? fields?.color}
            />
            <div className="field">
              <label htmlFor={logoField}>Logo kantong (opsional)</label>
              <div className="wallet-logo-controls">
                <span className="item-icon wallet-icon">
                  <WalletLogoImage
                    src={visibleLogo}
                    alt="Pratinjau logo kantong"
                    fallback={<ImageIcon size={22} aria-hidden="true" />}
                  />
                </span>
                <input
                  ref={logoInput}
                  id={logoField}
                  name="logo"
                  type="file"
                  accept={walletLogoTypes.join(",")}
                  aria-describedby={
                    logoField +
                    "-help" +
                    (logoFieldError ? " " + logoField + "-error" : "")
                  }
                  aria-invalid={logoFieldError ? true : undefined}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (!file) return;
                    clearResult();
                    if (
                      file.size > walletLogoUploadLimit ||
                      !file.size ||
                      (file.type && !walletLogoTypes.includes(file.type))
                    ) {
                      event.currentTarget.value = "";
                      setLogo(undefined);
                      setLogoError(
                        file.size > walletLogoUploadLimit
                          ? walletLogoSizeError
                          : walletLogoFormatError,
                      );
                    } else {
                      setLogoError(undefined);
                      setLogo({ file, url: URL.createObjectURL(file) });
                    }
                  }}
                />
              </div>
              <small id={logoField + "-help"}>
                PNG, JPEG, atau WebP, maksimal 2 MiB.
              </small>
              {logoFieldError && (
                <small
                  className="field-error"
                  id={logoField + "-error"}
                  role={logoError ? "alert" : undefined}
                >
                  {logoFieldError}
                </small>
              )}
              {(visibleLogo || logo !== undefined || logoError) && (
                <div className="item-actions">
                  {visibleLogo && (
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() => resetLogoChoice(true)}
                    >
                      Hapus logo
                    </button>
                  )}
                  {(logo !== undefined || logoError) && (
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() => resetLogoChoice(false)}
                    >
                      Batalkan perubahan logo
                    </button>
                  )}
                </div>
              )}
            </div>
            <Field label="Catatan (opsional)" error={fields?.note}>
              <textarea
                name="note"
                maxLength={1000}
                rows={2}
                defaultValue={wallet?.note}
              />
            </Field>
          </div>
        </details>
      </fieldset>
      <FormFooter
        pending={pending}
        cancel={cancel}
        blocked={!!logoError}
        label={wallet ? "Simpan perubahan" : "Buat kantong"}
      />
    </form>
  );
}

export function CategoryButton({
  category,
  initialKind = "expense",
}: {
  category?: CategoryView;
  initialKind?: CategoryView["kind"];
}) {
  const { modal, form } = useFinanceDialog(
    category ? "Perubahan kategori disimpan." : "Kategori berhasil dibuat.",
    category ? "category-" + category.kind : undefined,
  );
  return (
    <Modal
      {...modal}
      title={category ? "Ubah kategori" : "Tambah kategori"}
      trigger={
        category ? (
          <button
            className="icon-button"
            type="button"
            aria-label={`Ubah kategori ${category.name}`}
          >
            <Pencil size={17} aria-hidden="true" />
          </button>
        ) : (
          <button className="button secondary" type="button">
            <Plus size={17} aria-hidden="true" /> Tambah kategori
            <span className="sr-only">
              {" "}
              {kindLabels[initialKind].toLowerCase()}
            </span>
          </button>
        )
      }
    >
      <CategoryForm
        category={category}
        initialKind={initialKind}
        submission={form}
      />
    </Modal>
  );
}

function CategoryForm({
  category,
  initialKind,
  submission,
}: {
  category?: CategoryView;
  initialKind: CategoryView["kind"];
  submission: Submission;
}) {
  const { pending, result, submit, cancel } = submission;
  const fields = result?.fields;
  return (
    <form
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        submit(() =>
          categoryAction(
            {
              name: text(form, "name"),
              kind: text(form, "kind"),
              icon: text(form, "icon") || null,
              color: text(form, "color") || null,
            },
            category
              ? { id: category.id, version: category.version }
              : undefined,
          ),
        );
      }}
    >
      <FormResult value={result} pending={pending} />
      <fieldset className="form-fields" disabled={pending}>
        <Field label="Nama kategori" error={fields?.name}>
          <input
            name="name"
            required
            maxLength={80}
            defaultValue={category?.name}
            autoComplete="off"
            placeholder="Contoh Pendidikan"
          />
        </Field>
        <Field
          label="Jenis kategori"
          error={fields?.kind}
          help={
            category
              ? "Perubahan jenis tersedia sebelum kategori dipakai dalam transaksi."
              : undefined
          }
        >
          <select name="kind" defaultValue={category?.kind ?? initialKind}>
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
          </select>
        </Field>
        <details className="form-options">
          <summary>Ikon dan warna</summary>
          <AppearancePicker
            entity="category"
            initialIcon={category?.icon}
            initialColor={category?.color}
            error={fields?.icon ?? fields?.color}
          />
        </details>
      </fieldset>
      <FormFooter pending={pending} cancel={cancel} label="Simpan kategori" />
    </form>
  );
}

type TransactionContext = {
  wallets: WalletView[];
  categories: CategoryView[];
  timezone: string;
  transaction?: TransactionView;
  walletId?: string;
};

export function TransactionButton({
  wallets,
  categories,
  timezone,
  transaction,
  kind = "expense",
  walletId,
  trigger,
  returnFocus,
}: DialogTrigger &
  TransactionContext & {
    kind?: TransactionView["kind"];
  }) {
  const { modal, form } = useFinanceDialog(
    transaction
      ? "Perubahan transaksi disimpan."
      : "Transaksi berhasil dicatat.",
  );
  return (
    <Modal
      {...modal}
      title={transaction ? "Ubah transaksi" : "Catat transaksi"}
      returnFocus={returnFocus}
      trigger={
        trigger ?? (
          <button className="button primary" type="button">
            <Plus size={18} aria-hidden="true" /> Catat transaksi
          </button>
        )
      }
    >
      <TransactionForm
        wallets={wallets}
        categories={categories}
        timezone={timezone}
        transaction={transaction}
        initialKind={kind}
        walletId={walletId}
        submission={form}
      />
    </Modal>
  );
}

const transactionKinds = [
  { key: "expense", icon: ArrowUpRight },
  { key: "income", icon: ArrowDownLeft },
  { key: "transfer", icon: ArrowLeftRight },
] as const;

function TransactionForm({
  wallets,
  categories,
  timezone,
  transaction,
  initialKind,
  walletId,
  submission,
}: TransactionContext & {
  initialKind: TransactionView["kind"];
  submission: Submission;
}) {
  const [kind, setKind] = useState(transaction?.kind ?? initialKind);
  const [sourceId, setSourceId] = useState(
    transaction?.sourceId ?? walletId ?? "",
  );
  const [destinationId, setDestinationId] = useState(
    transaction?.destinationId ??
      (initialKind === "income" ? (walletId ?? "") : ""),
  );
  const [feeAmount, setFeeAmount] = useState(
    transaction?.feeAmount === "0" ? "" : (transaction?.feeAmount ?? ""),
  );
  const { pending, result, submit, cancel, clearResult } = submission;
  const fields = result?.fields;
  const available = wallets.filter(
    (wallet) =>
      !wallet.archivedAt ||
      wallet.id === transaction?.sourceId ||
      wallet.id === transaction?.destinationId,
  );
  const categoryOptions = categories.filter(
    (category) =>
      category.kind === kind &&
      (!category.archivedAt || category.id === transaction?.categoryId),
  );
  const feeCategories = categories.filter(
    (category) =>
      category.kind === "expense" &&
      (!category.archivedAt || category.id === transaction?.feeCategoryId),
  );
  const transfer = kind === "transfer";
  const hasFee = /^[0-9]{1,20}$/.test(feeAmount) && /[1-9]/.test(feeAmount);
  const missingWallets = available.length < (transfer ? 2 : 1);
  const missingCategories = transfer
    ? hasFee && feeCategories.length === 0
    : categoryOptions.length === 0;

  function changeKind(next: TransactionView["kind"]) {
    clearResult();
    setKind(next);
    if (next === "income" && !destinationId && walletId)
      setDestinationId(walletId);
    if (next === "transfer" && sourceId === destinationId) setDestinationId("");
  }

  return (
    <form
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        if (missingWallets || missingCategories) return;
        const form = new FormData(event.currentTarget);
        submit(() =>
          transactionAction({
            ...(transaction
              ? { id: transaction.id, version: transaction.version }
              : {}),
            kind,
            amount: text(form, "amount"),
            feeAmount: transfer ? feeAmount || "0" : "0",
            feeCategoryId:
              transfer && hasFee ? text(form, "feeCategoryId") || null : null,
            sourceId: kind === "income" ? null : sourceId || null,
            destinationId: kind === "expense" ? null : destinationId || null,
            categoryId: transfer ? null : text(form, "categoryId") || null,
            occurredAt: text(form, "occurredAt"),
            note: text(form, "note"),
          }),
        );
      }}
    >
      <FormResult value={result} pending={pending} />
      <fieldset className="form-fields" disabled={pending}>
        <fieldset className="kind-picker">
          <legend>Jenis transaksi</legend>
          <div>
            {transactionKinds.map(({ key, icon: Icon }) => (
              <label key={key}>
                <input
                  type="radio"
                  name="kind"
                  value={key}
                  checked={kind === key}
                  onChange={() => changeKind(key)}
                />
                <span>
                  <Icon size={17} aria-hidden="true" /> {kindLabels[key]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {missingWallets && (
          <div className="form-note">
            <p>
              {transfer
                ? "Transfer memerlukan dua kantong berbeda yang tersedia."
                : "Transaksi memerlukan kantong yang tersedia."}
            </p>
            <Link className="text-link" href="/kantong">
              Kelola kantong
            </Link>
          </div>
        )}
        {missingCategories && (
          <div className="form-note">
            <p>
              {transfer
                ? "Pilih kategori pengeluaran untuk biaya transfer."
                : "Tambahkan kategori aktif untuk jenis transaksi ini."}
            </p>
            <Link className="text-link" href="/kategori">
              Kelola kategori
            </Link>
          </div>
        )}
        <Field
          label="Nominal"
          error={fields?.amount}
          prefix="Rp"
          help="Rupiah utuh tanpa titik atau koma."
        >
          <input
            name="amount"
            inputMode="numeric"
            pattern="[0-9]+"
            maxLength={20}
            required
            defaultValue={transaction?.amount}
            placeholder="0"
          />
        </Field>
        <div className="form-grid">
          {kind !== "income" && (
            <Field label="Kantong sumber" error={fields?.sourceId}>
              <select
                name="sourceId"
                required
                value={sourceId}
                onChange={(event) => {
                  const selected = event.target.value;
                  setSourceId(selected);
                  if (selected === destinationId && transfer)
                    setDestinationId("");
                }}
              >
                <option value="" disabled>
                  Pilih kantong
                </option>
                {available.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name}
                    {wallet.archivedAt ? " (arsip)" : ""}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {kind !== "expense" && (
            <Field label="Kantong tujuan" error={fields?.destinationId}>
              <select
                name="destinationId"
                required
                value={destinationId}
                onChange={(event) => setDestinationId(event.target.value)}
              >
                <option value="" disabled>
                  Pilih kantong
                </option>
                {available
                  .filter((wallet) => !transfer || wallet.id !== sourceId)
                  .map((wallet) => (
                    <option key={wallet.id} value={wallet.id}>
                      {wallet.name}
                      {wallet.archivedAt ? " (arsip)" : ""}
                    </option>
                  ))}
              </select>
            </Field>
          )}
          {!transfer && (
            <Field label="Kategori" error={fields?.categoryId}>
              <select
                key={kind}
                name="categoryId"
                required
                defaultValue={
                  transaction?.kind === kind
                    ? (transaction.categoryId ?? "")
                    : ""
                }
              >
                <option value="" disabled>
                  Pilih kategori
                </option>
                {categoryOptions.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                    {category.archivedAt ? " (arsip)" : ""}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
        <Field
          label="Tanggal & waktu"
          help={timezone}
          error={fields?.occurredAt}
        >
          <input
            name="occurredAt"
            type="datetime-local"
            required
            defaultValue={localInput(
              transaction?.occurredAt ?? new Date(),
              timezone,
            )}
            max={localInput(new Date(), timezone)}
          />
        </Field>
        {transfer && (
          <div className="form-grid">
            <Field
              label="Biaya transfer (opsional)"
              error={fields?.feeAmount}
              prefix="Rp"
              help="Biaya atau pajak mengurangi saldo kantong sumber."
            >
              <input
                name="feeAmount"
                inputMode="numeric"
                pattern="[0-9]+"
                maxLength={20}
                value={feeAmount}
                onChange={(event) => setFeeAmount(event.target.value)}
                placeholder="0"
              />
            </Field>
            {hasFee && (
              <Field label="Kategori biaya" error={fields?.feeCategoryId}>
                <select
                  name="feeCategoryId"
                  required
                  defaultValue={transaction?.feeCategoryId ?? ""}
                >
                  <option value="" disabled>
                    Pilih kategori pengeluaran
                  </option>
                  {feeCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                      {category.archivedAt ? " (arsip)" : ""}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
        )}
        <details className="form-options">
          <summary>Catatan (opsional)</summary>
          <Field label="Catatan transaksi" error={fields?.note}>
            <textarea
              name="note"
              maxLength={1000}
              rows={2}
              defaultValue={transaction?.note}
            />
          </Field>
        </details>
      </fieldset>
      <FormFooter
        pending={pending}
        cancel={cancel}
        blocked={missingWallets || missingCategories}
        label={transaction ? "Simpan perubahan" : "Catat transaksi"}
      />
    </form>
  );
}

export function ArchiveButton({
  item,
  entity,
  trigger,
  returnFocus,
  focusId,
}: DialogTrigger & {
  item: WalletView | CategoryView;
  entity: "wallet" | "category";
  focusId?: string;
}) {
  const archived = !!item.archivedAt;
  const label = archived ? "Pulihkan" : "Arsipkan";
  const noun = entity === "wallet" ? "kantong" : "kategori";
  const { modal, form } = useFinanceDialog(
    archived ? "Item dipulihkan." : "Item diarsipkan.",
    focusId,
  );
  const Icon = archived ? RotateCcw : Archive;
  return (
    <Modal
      {...modal}
      confirmation
      title={`${label} ${noun}?`}
      description={
        archived
          ? "Item akan tersedia kembali untuk pencatatan baru."
          : "Riwayat tetap tersimpan. Anda dapat memulihkan item dari arsip."
      }
      returnFocus={returnFocus}
      trigger={
        trigger ?? (
          <button
            type="button"
            className="icon-button"
            aria-label={`${label} ${item.name}`}
          >
            <Icon size={17} aria-hidden="true" />
          </button>
        )
      }
    >
      <form
        aria-busy={form.pending}
        onSubmit={(event) => {
          event.preventDefault();
          const identity = { id: item.id, version: item.version };
          form.submit(() =>
            entity === "wallet"
              ? walletArchiveAction(identity, !archived)
              : categoryArchiveAction(identity, !archived),
          );
        }}
      >
        <p className="confirm-name">{item.name}</p>
        <FormResult value={form.result} pending={form.pending} />
        <FormFooter pending={form.pending} cancel={form.cancel} label={label} />
      </form>
    </Modal>
  );
}

export function DeleteButton({
  transaction,
  returnFocus,
  focusId,
}: {
  transaction: TransactionView;
  returnFocus: RefObject<HTMLButtonElement | null>;
  focusId: string;
}) {
  const { modal, form } = useFinanceDialog("Transaksi dihapus.", focusId);
  return (
    <Modal
      {...modal}
      confirmation
      title="Hapus transaksi?"
      description="Transaksi akan dikeluarkan dari riwayat. Saldo semua kantong terkait akan dihitung ulang."
      returnFocus={returnFocus}
      trigger={
        <button type="button" className="action-menu-item action-menu-danger">
          <Trash2 size={17} aria-hidden="true" /> Hapus transaksi
        </button>
      }
    >
      <form
        aria-busy={form.pending}
        onSubmit={(event) => {
          event.preventDefault();
          form.submit(() =>
            transactionDeleteAction({
              id: transaction.id,
              version: transaction.version,
            }),
          );
        }}
      >
        <p className="confirm-name">
          {kindLabels[transaction.kind]} · {formatMoney(transaction.amount)}
          {transaction.note && ` · ${transaction.note}`}
        </p>
        <FormResult value={form.result} pending={form.pending} />
        <FormFooter
          pending={form.pending}
          cancel={form.cancel}
          danger
          label="Hapus transaksi"
        />
      </form>
    </Modal>
  );
}
