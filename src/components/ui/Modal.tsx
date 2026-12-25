"use client";
// Generic modal wrapper — shared overlay + container, eliminates duplication across modals.
// Built on Radix Dialog for the dialog role, focus trap, focus return and an
// Escape that closes only the topmost dialog.
import { useTranslations } from "next-intl";
import type { KeyboardEvent, ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { motion } from "@/components/ui/motion";
import { cardSurfaceClassName } from "@/components/ui/Card";
import { DIALOG_CLOSE_TARGET } from "@/components/ui/dialog-layout";
import { cn } from "@/components/ui/utils";
import { useDialogFocusReturn } from "@/hooks/useDialogFocusReturn";

interface ModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /**
   * Heading drawn in the modal's own header, which also names the dialog.
   * Leave it out only when the children render a `ModalTitle`.
   */
  readonly title?: string;
  /** Max width class, defaults to "max-w-lg" */
  readonly maxWidth?: string;
  readonly className?: string;
  readonly children: ReactNode;
  /** Show X close button in top-right corner (default true) */
  readonly showClose?: boolean;
  /**
   * Reads every key press made inside the dialog: the focus trap keeps focus there, so each one
   * bubbles to the dialog element. Escape still closes the dialog whatever this does.
   */
  readonly onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  /**
   * Handles Escape instead of `onClose`, for a dialog where Escape and a press outside mean
   * different things (the primer editor drops its draft on Escape and saves it on a press
   * outside). Radix calls `onClose` for both, before any child sees the key. Left out, Escape
   * calls `onClose`.
   */
  readonly onEscape?: () => void;
  /**
   * Where focus goes on close when the element that opened the modal has left the page, instead
   * of `<body>`. Keep it stable across renders (a `useCallback`). Left out, focus returns to the
   * opener only.
   */
  readonly returnFocusFallback?: () => HTMLElement | null;
  /**
   * Moves focus inside the dialog as it opens, for a dialog that starts on a field: the first
   * control, where focus goes by default, is the close button. Stable across renders.
   */
  readonly placeFocus?: () => void;
  /**
   * Runs once the dialog has closed and the focus is back where it was: the moment to open another
   * dialog or to focus something else. Stable across renders.
   */
  readonly onClosed?: () => void;
}

/** Radix's Escape handler for `onEscape`: run it and keep Radix from closing through `onClose`. */
function escapeHandler(
  onEscape: (() => void) | undefined
): ((event: globalThis.KeyboardEvent) => void) | undefined {
  if (!onEscape) return undefined;
  return (event) => {
    event.preventDefault();
    onEscape();
  };
}

/**
 * Heading for a modal that draws its own header instead of passing `title`.
 * It renders an `<h2>` and gives the dialog its accessible name.
 */
export const ModalTitle = Dialog.Title;

/**
 * Centered modal dialog on the app's card surface.
 *
 * Focus moves to the first control on open, or where `placeFocus` puts it, stays inside while open, and goes
 * back to the element that opened it on close, or to `returnFocusFallback`
 * when that element has left the page. Escape and a press outside the
 * panel close it; with dialogs stacked, only the top one closes.
 */
export function Modal({
  open,
  onClose,
  title,
  maxWidth = "max-w-lg",
  className,
  children,
  showClose = true,
  onKeyDown,
  onEscape,
  returnFocusFallback,
  placeFocus,
  onClosed,
}: ModalProps) {
  const t = useTranslations("common");
  const focus = useDialogFocusReturn(returnFocusFallback, placeFocus, onClosed);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        {/* Fixed to the viewport, so the body's side padding does not move it: the overlay pads by
            the side safe-area insets itself, and a dialog as wide as the screen (the printing
            selector's max-w-5xl) stays clear of a notch in landscape (I-40 requirement 2.1). */}
        <Dialog.Overlay asChild>
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 safe-px-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <Dialog.Content
              asChild
              {...focus}
              onKeyDown={onKeyDown}
              onEscapeKeyDown={escapeHandler(onEscape)}
            >
              <motion.div
                className={cn(
                  cardSurfaceClassName,
                  "mx-4 w-full shadow-[var(--lumen-shadow-lg)]",
                  maxWidth,
                  className
                )}
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
              >
                {(title || showClose) && (
                  <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--line)]">
                    {title && (
                      <Dialog.Title className="min-w-0 text-base font-semibold text-[var(--text-primary)] [overflow-wrap:anywhere]">
                        {title}
                      </Dialog.Title>
                    )}
                    {showClose && (
                      <Dialog.Close
                        className={cn(
                          DIALOG_CLOSE_TARGET,
                          "ml-auto text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                        )}
                        aria-label={t("actions.close")}
                      >
                        <X className="w-4 h-4" />
                      </Dialog.Close>
                    )}
                  </div>
                )}
                {children}
              </motion.div>
            </Dialog.Content>
          </motion.div>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
