"use client";
// Focus return for Radix dialogs that open from state rather than a Dialog.Trigger
import { useMemo, useRef } from "react";

/** The `Dialog.Content` focus props that `useDialogFocusReturn` supplies. */
export interface DialogFocusReturnProps {
  readonly onOpenAutoFocus: (event: Event) => void;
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
 * Opening still moves focus to the dialog's first control, unless the dialog
 * places it itself with `placeFocus`: the opener is recorded first either way.
 *
 * The opener can leave while the dialog is open: the collection's empty state,
 * whose "Add cards" opens the add dialog, unmounts once a first card is added.
 * `fallback` then names where focus goes instead of `<body>`. It also applies
 * when the opener is still there but disabled, and when nothing had focus as
 * the dialog opened: the header's Import is disabled while it creates a deck,
 * and a disabled button loses focus to `<body>`.
 *
 * When another dialog has already taken the place of the one that closes
 * (`OnDemandDialog` puts the loaded dialog where its loading state was), focus
 * stays in it: fetching it back to the opener would make Radix's trap return it
 * with the field's text selected, and the next letter typed would replace the
 * ones before.
 *
 * @param fallback - the element to focus when there was no opener, or it has
 *   left the page or is disabled; read on close, and stable across renders (a `useCallback`)
 * @param placeFocus - moves focus inside the dialog as it opens, instead of
 *   Radix's move to its first control; stable across renders (a `useCallback`)
 * @param onClosed - runs last on close, once the focus is back; stable across
 *   renders (a `useCallback`)
 * @returns props to spread onto `Dialog.Content`
 */
export function useDialogFocusReturn(
  fallback?: () => HTMLElement | null,
  placeFocus?: () => void,
  onClosed?: () => void
): DialogFocusReturnProps {
  const returnTarget = useRef<HTMLElement | null>(null);

  return useMemo(
    () => ({
      onOpenAutoFocus: (event: Event) => {
        const active = document.activeElement;
        returnTarget.current =
          active instanceof HTMLElement && active !== document.body
            ? active
            : null;
        if (!placeFocus) return;
        event.preventDefault();
        placeFocus();
      },
      onCloseAutoFocus: (event: Event) => {
        event.preventDefault();
        giveFocusBack(returnTarget.current, fallback);
        returnTarget.current = null;
        onClosed?.();
      },
    }),
    [fallback, placeFocus, onClosed]
  );
}

/** Focuses `opener`, or what `fallback` names when it cannot take the focus. */
function giveFocusBack(
  opener: HTMLElement | null,
  fallback: (() => HTMLElement | null) | undefined
): void {
  if (anotherDialogHasFocus(opener)) return;
  // A disabled button, such as the Delete of a folder just deleted, refuses focus.
  opener?.focus();
  if (opener !== null && document.activeElement === opener) return;
  fallback?.()?.focus();
}

/** Whether focus is inside an open dialog that `opener` is not part of. */
function anotherDialogHasFocus(opener: HTMLElement | null): boolean {
  const dialog = document.activeElement?.closest(
    "[role='dialog'], [role='alertdialog']"
  );
  return dialog != null && !dialog.contains(opener);
}
