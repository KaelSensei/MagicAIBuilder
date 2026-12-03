"use client";
/**
 * How a dialog that reports a result closes: by hand, or by itself a moment
 * after a success, and in both cases with its content cleared once it has
 * closed. The reset is `useResetAfterClose`'s, so a dialog reopened before it
 * runs gets it at once and never shows the last session's result.
 *
 * No timer outlives the moment it was set for: unmounting cancels the pending
 * close and the pending reset, a success reported after unmount (a save still
 * running when the dialog went away) schedules nothing, and reopening cancels
 * the pending close, which belonged to the session the player has already
 * closed.
 *
 * @module hooks/useDialogClosing
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { useResetAfterClose } from "@/hooks/useResetAfterClose";

/** How long a success stays on screen before the dialog closes itself. */
const CLOSE_AFTER_SUCCESS_MS = 1200;

/** The two ways the dialog closes. */
export interface DialogClosing {
  /** Closes the dialog now, and resets its content once it has closed. */
  readonly close: () => void;
  /**
   * Closes the dialog a moment from now, once the player has read the
   * success, unless it is reopened or unmounted first.
   */
  readonly closeSoon: () => void;
}

/**
 * Closes a dialog by hand or a moment after a success, then resets it.
 *
 * `setOpen` and `reset` must keep their identity across renders.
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
  const scheduleReset = useResetAfterClose(open, reset);
  const pendingClose = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );

  // A save still running at unmount calls closeSoon later; it must then
  // schedule nothing.
  const mounted = useRef(false);

  const cancelClose = useCallback(() => {
    clearTimeout(pendingClose.current);
    pendingClose.current = undefined;
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelClose();
    };
  }, [cancelClose]);

  useLayoutEffect(() => {
    if (open) cancelClose();
  }, [open, cancelClose]);

  const close = useCallback(() => {
    setOpen(false);
    scheduleReset();
  }, [setOpen, scheduleReset]);

  const closeSoon = useCallback(() => {
    cancelClose();
    if (!mounted.current) return;
    pendingClose.current = setTimeout(() => {
      pendingClose.current = undefined;
      close();
    }, CLOSE_AFTER_SUCCESS_MS);
  }, [cancelClose, close]);

  return { close, closeSoon };
}
