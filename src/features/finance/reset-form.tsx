"use client";

import { messages } from "../../lib/i18n";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resetAction } from "./actions";
import type { ActionResult } from "./types";

export function ResetForm() {
  const [confirmation, setConfirmation] = useState("");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const working = useRef(false);
  const router = useRouter();
  return (
    <form
      className="reset-form"
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        if (working.current || confirmation !== "RESET") return;
        working.current = true;
        setResult(null);
        start(async () => {
          try {
            const response = await resetAction({ confirmation });
            setResult(response);
            if (response.ok) {
              setConfirmation("");
              router.refresh();
            }
          } catch {
            setResult({
              ok: false,
              message: messages.connectionLostCheckTheDashboard,
            });
          } finally {
            working.current = false;
          }
        });
      }}
    >
      <label className="field">
        <span>{messages.typeResetToConfirm}</span>
        <input
          value={confirmation}
          disabled={pending}
          onChange={(event) => setConfirmation(event.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
      </label>
      <p role="status">{result?.ok && result.message}</p>
      <p role="alert" className="field-error">
        {result && !result.ok && result.message}
      </p>
      <button
        className="button danger"
        type="submit"
        disabled={pending || confirmation !== "RESET"}
      >
        {pending ? messages.resetting : messages.deleteAllData}
      </button>
    </form>
  );
}
