"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

export function ActionMenu({
  label,
  buttonClass,
  trigger,
  triggerRef,
  children,
}: {
  label: string;
  buttonClass: string;
  trigger: ReactNode;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const localTrigger = useRef<HTMLButtonElement>(null);
  const button = triggerRef ?? localTrigger;
  const id = useId();

  useLayoutEffect(() => {
    const trigger = button.current;
    const options = panel.current;
    if (!open || !trigger || !options) return;

    const refresh = () => {
      const triggerRect = trigger.getBoundingClientRect();
      const padding =
        Number.parseFloat(
          getComputedStyle(document.documentElement).scrollPaddingBlockEnd,
        ) || 0;
      const above = triggerRect.top - 8;
      const below = window.innerHeight - padding - triggerRect.bottom - 8;
      const opensAbove = options.scrollHeight > below && above > below;
      options.dataset.side = opensAbove ? "above" : "below";
      options.style.maxHeight = Math.max(1, opensAbove ? above : below) + "px";
    };

    refresh();
    window.addEventListener("resize", refresh);
    window.addEventListener("scroll", refresh, { passive: true });
    return () => {
      window.removeEventListener("resize", refresh);
      window.removeEventListener("scroll", refresh);
    };
  }, [button, open]);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target))
        setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  return (
    <div
      ref={root}
      className="action-menu"
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          setOpen(false);
      }}
      onKeyDown={(event) => {
        if (
          open &&
          event.key === "Escape" &&
          event.currentTarget.contains(event.target as Node)
        ) {
          event.stopPropagation();
          setOpen(false);
          button.current?.focus();
        }
      }}
    >
      <button
        ref={button}
        className={buttonClass}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {trigger}
      </button>
      <div id={id} ref={panel} className="action-menu-panel" hidden={!open}>
        {children}
      </div>
    </div>
  );
}
