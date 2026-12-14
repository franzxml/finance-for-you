"use client";

import { messages } from "../../lib/i18n";

import { useRef } from "react";
import { Ellipsis, Pencil } from "lucide-react";
import { ActionMenu } from "../../components/action-menu";
import { DeleteButton, TransactionButton } from "./forms";
import type { CategoryView, TransactionView, WalletView } from "./types";

export function TransactionActions({
  transaction,
  wallets,
  categories,
  timezone,
  label,
  focusId,
}: {
  transaction: TransactionView;
  wallets: WalletView[];
  categories: CategoryView[];
  timezone: string;
  label: string;
  focusId: string;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <ActionMenu
      label={label}
      triggerRef={trigger}
      buttonClass="icon-button"
      trigger={<Ellipsis size={20} aria-hidden="true" />}
    >
      <TransactionButton
        transaction={transaction}
        wallets={wallets}
        categories={categories}
        timezone={timezone}
        returnFocus={trigger}
        trigger={
          <button className="action-menu-item" type="button">
            <Pencil size={17} aria-hidden="true" /> {messages.editTransaction}
          </button>
        }
      />
      <DeleteButton
        transaction={transaction}
        returnFocus={trigger}
        focusId={focusId}
      />
    </ActionMenu>
  );
}
