"use client";
/**
 * A dialog whose code loads on demand, in a chunk of its own (I-71 slice 7).
 *
 * Shared UI. A slot module (`ExportModalSlot`, `BracketAuditDialogSlot`)
 * renders this around the dialog it loads, mounted with the page and closed.
 *
 * - Once the page is idle, the dialog's code is loaded, so a press usually
 *   opens the dialog at once.
 * - A press made before the code has arrived opens the dialog's own loading
 *   state: the shared `Modal`, under the dialog's title, saying it is
 *   loading. Closing it (Escape, its close button, a press outside) cancels
 *   the press, and the dialog does not open later by itself. When the code
 *   lands first, the loaded dialog takes its place, focus inside, and gives
 *   focus back to the opener when it closes.
 * - When the code fails to load, that same `Modal` says so and offers Try
 *   again, which imports the code again; the rest of the page stays usable.
 *
 * @module ui/OnDemandDialog
 */
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import type { OnDemandPart } from "@/lib/async/on-demand-part";
import { useOnDemandPart, useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import { Modal } from "./Modal";
import { OnDemandFailure } from "./OnDemandFailure";

/**
 * A control of the dialog that works before its code has arrived, such as the
 * line a player types in. Its value lives above the dialog, so that the loaded
 * dialog goes on from it.
 */
export interface DialogStandIn {
  readonly control: ReactNode;
  /** Puts focus on the control as the dialog opens; stable across renders. */
  readonly placeFocus: () => void;
}

/** The dialog's code, and whether the player has it open. */
export interface OnDemandDialogProps<T> {
  /** The dialog's code, created once in its slot module. */
  readonly part: OnDemandPart<T>;
  /** Whether the player has the dialog open. */
  readonly open: boolean;
  /** The dialog's own title, which names it until its code has arrived. */
  readonly title: string;
  /** Closes the dialog; before its code has arrived, cancels the press. */
  readonly onClose: () => void;
  /**
   * Where focus goes when the player closes the loading state and the opener has left the page
   * (`Modal`). The loaded dialog takes its own.
   */
  readonly returnFocusFallback?: () => HTMLElement | null;
  /** What the player can already do before the code has arrived; none by default. */
  readonly standIn?: DialogStandIn;
  /** Renders the dialog from its loaded code, open or closed. */
  readonly children: (code: T) => ReactNode;
}

/**
 * The dialog from its loaded code; while it is open and its code has not
 * arrived, its loading state or its failure, under the dialog's title.
 */
export function OnDemandDialog<T>({
  part,
  open,
  title,
  onClose,
  returnFocusFallback,
  standIn,
  children,
}: OnDemandDialogProps<T>) {
  useWarmUpWhenIdle(part);
  const code = useOnDemandPart(part, open);
  useFocusHandOff(open && code.status !== "ready", open);
  if (code.status === "ready") return children(code.value);
  if (!open) return null;
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      returnFocusFallback={returnFocusFallback}
      placeFocus={standIn?.placeFocus}
    >
      <div className="space-y-3 px-5 py-4">
        {standIn?.control}
        {code.status === "failed" ? (
          <OnDemandFailure onRetry={() => void part.load()} />
        ) : (
          <LoadingLine />
        )}
      </div>
    </Modal>
  );
}

/**
 * Puts focus back on the dialog's opener when the loaded dialog replaces the
 * loading state, so that closing the loaded dialog gives focus back to it.
 *
 * The loading state and the loaded dialog are two Radix dialogs, and each
 * records whatever has focus when it mounts as the element to focus again on
 * close. When the loaded one mounts, the loading one has just left with focus
 * inside it, and Radix hands that focus back only after a timeout, so the
 * loaded dialog would record `<body>`. A layout effect runs before Radix's
 * own mount effect: focusing the opener there makes the loaded dialog record
 * it, and then move focus inside as usual.
 *
 * @param waiting - the dialog is open and its code has not arrived
 * @param open - the dialog is open
 */
function useFocusHandOff(waiting: boolean, open: boolean): void {
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (waiting) {
      opener.current ??= focusedElement();
      return;
    }
    const target = opener.current;
    opener.current = null;
    if (open && target?.isConnected) target.focus();
  }, [waiting, open]);
}

/** The element that has focus, or null when none does. */
function focusedElement(): HTMLElement | null {
  const active = document.activeElement;
  return active instanceof HTMLElement ? active : null;
}

/** The loading state's one line. */
function LoadingLine() {
  const t = useTranslations("common.onDemand");
  return (
    <output className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
      <Loader2
        className="h-4 w-4 animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
      {t("loading")}
    </output>
  );
}
