"use client";

import { messages } from "../lib/i18n";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useRef, type ReactNode, type RefObject } from "react";

export function Modal({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  pending,
  confirmation,
  returnFocus,
  focusAfterSuccess,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  trigger: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
  pending?: boolean;
  confirmation?: boolean;
  returnFocus?: RefObject<HTMLButtonElement | null>;
  focusAfterSuccess?: string;
}) {
  const content = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          ref={content}
          className={
            confirmation ? "modal-content confirmation" : "modal-content"
          }
          {...(description ? {} : { "aria-describedby": undefined })}
          onOpenAutoFocus={(event) => {
            const target = confirmation
              ? content.current?.querySelector<HTMLButtonElement>(
                  "[data-cancel]",
                )
              : heading.current;
            if (target) {
              event.preventDefault();
              target.focus();
            }
          }}
          onCloseAutoFocus={(event) => {
            const target =
              (focusAfterSuccess &&
                document.getElementById(focusAfterSuccess)) ||
              returnFocus?.current;
            if (target?.isConnected) {
              event.preventDefault();
              target.focus();
            }
          }}
          onPointerDownOutside={(event) => {
            if (!confirmation || pending) event.preventDefault();
          }}
          onEscapeKeyDown={(event) => {
            if (pending) event.preventDefault();
          }}
        >
          <div className="modal-heading">
            <div>
              <Dialog.Title ref={heading} tabIndex={-1}>
                {title}
              </Dialog.Title>
              {description && (
                <Dialog.Description>{description}</Dialog.Description>
              )}
            </div>
            <Dialog.Close
              className="icon-button"
              aria-label={messages.closeDialog}
              disabled={pending}
            >
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
