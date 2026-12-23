"use client";
// Focus return for Radix dialogs that open from state rather than a Dialog.Trigger
import { useMemo, useRef } from "react";

/** The `Dialog.Content` focus props that `useDialogFocusReturn` supplies. */
export interface DialogFocusReturnProps {
  readonly onOpenAutoFocus: () => void;
  readonly onCloseAutoFocus: (event: Event) => void;
}

/**
 * Returns focus to whatever opened a Radix dialog once it closes.
 *
 * A modal `Dialog.Content` focuses its `Dialog.Trigger` on close. Most dialogs
 * here open from state (`setOpen(true)`, a store flag) and have no trigger, so
 * focus fell to `<body>` and keyboard users lost their place. These handlers
 * remember the element that had focus when the dialog opened and focus it
 * again on close, if it is still on the page.
 *
 * Opening still moves focus to the dialog's first control: the open handler
 * only records, it does not prevent Radix's own initial focus.
 *
 * The opener can leave while the dialog is open: the collection's empty state,
 * whose "Add cards" opens the add dialog, unmounts once a first card is added.
 * `fallback` then names where focus goes instead of `<body>`. It also applies
 * when the opener is still there but disabled, and when nothing had focus as the dialog opened: the header's Import is disabled
 * while it creates a deck, and a disabled button loses focus to `<body>`.
 *
 * @param fallback - the element to focus when there was no opener, or it has
 *   left the page or is disabled; read on close, and stable across renders (a `useCallback`)
 * @returns props to spread onto `Dialog.Content`
 */
export function useDialogFocusReturn(
  fallback?: () => HTMLElement | null
): DialogFocusReturnProps {
  const returnTarget = useRef<HTMLElement | null>(null);

  return useMemo(
    () => ({
      onOpenAutoFocus: () => {
        const active = document.activeElement;
        returnTarget.current =
          active instanceof HTMLElement && active !== document.body
            ? active
            : null;
      },
      onCloseAutoFocus: (event: Event) => {
        event.preventDefault();
        const target = returnTarget.current;
        returnTarget.current = null;
        // A disabled button, such as the Delete of a folder just deleted, refuses focus.
        target?.focus();
        if (target !== null && document.activeElement === target) return;
        fallback?.()?.focus();
      },
    }),
    [fallback]
  );
}
