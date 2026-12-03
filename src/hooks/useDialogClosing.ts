"use client";
/**
 * How a dialog that reports a result closes: by hand, or by itself a moment
 * after a success, and in both cases with its content cleared once it has
 * closed. The reset is `useResetAfterClose`'s, so a dialog reopened before it
 * runs gets it at once and never shows the last session's result.
 *
 * No timer outlives the dialog: unmounting cancels the pending close and the
 * pending reset.
 *
 * @module hooks/useDialogClosing
 */
import { useCallback } from "react";
import { useResetAfterClose } from "@/hooks/useResetAfterClose";
import { useTimeouts } from "@/hooks/useTimeouts";

/** How long a success stays on screen before the dialog closes itself. */
const CLOSE_AFTER_SUCCESS_MS = 1200;

/** The two ways the dialog closes. */
export interface DialogClosing {
  /** Closes the dialog now, and resets its content once it has closed. */
  readonly close: () => void;
  /** Closes the dialog a moment from now, once the player has read the success. */
  readonly closeSoon: () => void;
}

/**
 * Closes a dialog by hand or a moment after a success, then resets it.
 *
 * `reset` must keep its identity across renders.
 *
 * @param open - whether the dialog is open now
 * @param setOpen - sets whether the dialog is open
 * @param reset - empties the dialog's content, such as its status line
 * @returns the dialog's two ways to close, each stable while `reset` is
 */
export function useDialogClosing(
  open: boolean,
  setOpen: (open: boolean) => void,
  reset: () => void
): DialogClosing {
  const schedule = useTimeouts();
  const scheduleReset = useResetAfterClose(open, reset);

  const close = useCallback(() => {
    setOpen(false);
    scheduleReset();
  }, [setOpen, scheduleReset]);

  const closeSoon = useCallback(() => {
    schedule(close, CLOSE_AFTER_SUCCESS_MS);
  }, [schedule, close]);

  return { close, closeSoon };
}
