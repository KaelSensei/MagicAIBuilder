"use client";
/**
 * Clears a dialog's content once its closing animation is over (#1876).
 *
 * First written for `ImportDialog`, and shared so that every dialog that
 * empties itself on close does it the same way.
 *
 * @module hooks/useResetAfterClose
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

/** How long the dialog keeps its content after closing: the length of the closing animation. */
const RESET_AFTER_CLOSE_MS = 200;

/**
 * Schedules `reset` once the closing animation is over, and returns the
 * function that schedules it.
 *
 * A pending reset never outlives the dialog: unmounting cancels it, so no
 * state update runs on a component that is gone. Reopening before it fires
 * applies it at once, before the paint, so the reopened dialog shows an empty
 * form and a late reset cannot wipe what the player types next.
 *
 * `reset` must keep its identity across renders.
 *
 * @param open - whether the dialog is open now
 * @param reset - empties the dialog's content
 * @returns the function that schedules the reset, stable while `reset` is
 */
export function useResetAfterClose(
  open: boolean,
  reset: () => void
): () => void {
  const pendingReset = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );

  const cancel = useCallback(() => {
    clearTimeout(pendingReset.current);
    pendingReset.current = undefined;
  }, []);

  useEffect(() => cancel, [cancel]);

  useLayoutEffect(() => {
    if (!open || pendingReset.current === undefined) return;
    cancel();
    reset();
  }, [open, cancel, reset]);

  return useCallback(() => {
    cancel();
    pendingReset.current = setTimeout(() => {
      pendingReset.current = undefined;
      reset();
    }, RESET_AFTER_CLOSE_MS);
  }, [cancel, reset]);
}
