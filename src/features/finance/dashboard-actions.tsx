"use client";

import { messages } from "../../lib/i18n";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Download, RotateCcw } from "lucide-react";
import { ActionMenu } from "../../components/action-menu";
import { useNotice } from "../../components/providers";

export function ExportButton({ inMenu = false }: { inMenu?: boolean }) {
  const [pending, setPending] = useState(false);
  const working = useRef(false);
  const notify = useNotice();

  async function download() {
    if (working.current) return;
    working.current = true;
    setPending(true);
    try {
      const response = await fetch("/api/ekspor", { cache: "no-store" });
      if (!response.ok) throw new Error(messages.dataExportFailed);
      const filename = response.headers
        .get("Content-Disposition")
        ?.match(/filename="(finance-for-you-\d{4}-\d{2}-\d{2}\.json)"/)?.[1];
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = filename ?? "finance-for-you.json";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify(messages.jsonDownloadStarted);
    } catch {
      notify(messages.dataExportFailedTryAgain, false);
    } finally {
      working.current = false;
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      className={inMenu ? "action-menu-item" : "button secondary"}
      onClick={download}
      disabled={pending}
    >
      <Download size={17} aria-hidden="true" />
      {pending
        ? messages.preparingExport
        : inMenu
          ? messages.exportData
          : messages.downloadAJsonCopy}
    </button>
  );
}

export function DashboardActions() {
  return (
    <ActionMenu
      label={messages.actions}
      buttonClass="button secondary"
      trigger={
        <>
          {messages.actions} <ChevronDown size={16} aria-hidden="true" />
        </>
      }
    >
      <ExportButton inMenu />
      <Link className="action-menu-item action-menu-danger" href="/reset">
        <RotateCcw size={17} aria-hidden="true" /> {messages.resetFinancialData}
      </Link>
    </ActionMenu>
  );
}
