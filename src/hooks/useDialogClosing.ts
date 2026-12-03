"use client";
/**
 * How a dialog that reports a result closes: by hand, or by itself a moment
 * after a success, and in both cases with its content cleared once it has
 * closed.
 *
 * No timer outlives the dialog: unmounting cancels the pending close and the
 * pending reset.
 *
 * @module hooks/useDialogClosing
 */
import { useCallback } from "react";
import { useTimeouts } from "@/hooks/useTimeouts";

/** How long a success stays on screen before the dialog closes itself. */
const CLOSE_AFTER_SUCCESS_MS = 1200;
/** How long the dialog keeps its content after closing: the length of the closing animation. */
const RESET_AFTER_CLOSE_MS = 200;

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
 * @param setOpen - sets whether the dialog is open
 * @param reset - empties the dialog's content, such as its status line
 * @returns the dialog's two ways to close, each stable while `reset` is
 */
export function useDialogClosing(
  setOpen: (open: boolean) => void,
  reset: () => void
): DialogClosing {
  const schedule = useTimeouts();

  const close = useCallback(() => {
    setOpen(false);
    schedule(reset, RESET_AFTER_CLOSE_MS);
  }, [setOpen, schedule, reset]);

  const closeSoon = useCallback(() => {
    schedule(close, CLOSE_AFTER_SUCCESS_MS);
  }, [schedule, close]);

  return { close, closeSoon };
}
