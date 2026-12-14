"use client";

import { messages } from "../lib/i18n";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { CheckCircle2, CircleAlert, X } from "lucide-react";

const Notice = createContext<(message: string, ok?: boolean) => void>(() => {});

export function useNotice() {
  return useContext(Notice);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [notice, setNotice] = useState<{ message: string; ok: boolean } | null>(
    null,
  );
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const notify = useCallback((message: string, ok = true) => {
    clearTimeout(timer.current);
    setNotice({ message, ok });
    if (ok) timer.current = setTimeout(() => setNotice(null), 6000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <Notice.Provider value={notify}>
      {children}
      <div className="sr-only" role="status">
        {notice?.ok && notice.message}
      </div>
      <div className="sr-only" role="alert">
        {notice && !notice.ok && notice.message}
      </div>
      {notice && (
        <div className={notice.ok ? "toast" : "toast toast-error"}>
          {notice.ok ? (
            <CheckCircle2 size={20} aria-hidden="true" />
          ) : (
            <CircleAlert size={20} aria-hidden="true" />
          )}
          <span>{notice.message}</span>
          <button
            className="icon-button"
            type="button"
            aria-label={messages.dismissNotification}
            onClick={() => setNotice(null)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </Notice.Provider>
  );
}
