/**
 * Shared layout classes for the Radix dialogs that do not go through `Modal`.
 *
 * The import, bulk edit, shopping list and proxy export dialogs each own their
 * width, padding and look; what they share is where they sit on the screen.
 * Below `sm` a dialog is a full-width sheet from the bottom edge, at most the
 * dynamic viewport high, so the on-screen keyboard never hides its top or its
 * actions (I-117 requirement 5.1). From `sm` up it is the centred box it has
 * always been (5.2); each dialog adds its own `sm:` width, and a lower height
 * cap when it wants one.
 *
 * At every width the dialog fits the window: what does not fit scrolls, and the
 * footer stays on screen. A laptop's window is often lower than a dialog that
 * grew with what the player pasted.
 */

import { MIN_TARGET_SIZE } from "./target-size";

/**
 * Places a dialog's `Dialog.Content`: a bottom sheet on a phone, centred from
 * `sm` up with 1rem clear above and below. It is the scroll container, so a
 * dialog must not add `overflow-hidden`.
 */
export const DIALOG_POSITION =
  "fixed inset-x-0 bottom-0 z-50 w-full max-h-dvh overflow-y-auto sm:max-h-[calc(100dvh-2rem)] sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2";

/**
 * Makes a dialog drawn by `Modal`, which centres its panel, the same sheet from
 * the bottom edge on a phone, above the home indicator. It scrolls once it is
 * taller than the window, at every width. Pass it as the modal's `className`.
 */
export const MODAL_PHONE_SHEET =
  "max-h-dvh overflow-y-auto max-sm:mx-0 max-sm:max-w-none max-sm:self-end max-sm:rounded-b-none max-sm:safe-pb-0";

/**
 * Holds a dialog's action buttons: stuck to the bottom of the dialog while its
 * body scrolls, at every width, and above the home indicator on a phone.
 */
export const DIALOG_FOOTER =
  "sticky bottom-0 bg-[var(--surface)] max-sm:safe-pb-4";

/**
 * {@link DIALOG_FOOTER} for a dialog padded by `p-6`. A stuck element stops at
 * its scroll container's padding, so the body showed again in the 24 px below
 * the buttons: the footer takes that padding over, at every width.
 */
export const DIALOG_FOOTER_IN_PADDING =
  "sticky -bottom-6 -mb-6 bg-[var(--surface)] max-sm:safe-pb-6 sm:pb-6";

/**
 * A dialog's close button: the 24 px floor everywhere, 44 px on a coarse
 * pointer, where it is the sheet's primary way out (I-117 requirement 6.1;
 * WCAG 2.2 SC 2.5.5, https://www.w3.org/TR/WCAG22/#target-size-enhanced,
 * checked 2026-12-21).
 */
export const DIALOG_CLOSE_TARGET = `${MIN_TARGET_SIZE} [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11`;
