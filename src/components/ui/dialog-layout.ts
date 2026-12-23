/**
 * Shared layout classes for the Radix dialogs that do not go through `Modal`.
 *
 * The import, bulk edit, shopping list and proxy export dialogs each own their
 * width, padding and look; what they share is where they sit on the screen.
 * Below `sm` a dialog is a full-width sheet from the bottom edge, at most the
 * dynamic viewport high, so the on-screen keyboard never hides its top or its
 * actions (I-117 requirement 5.1). From `sm` up it is the centred box it has
 * always been (5.2); each dialog adds its own `sm:` width and height caps.
 */

import { MIN_TARGET_SIZE } from "./target-size";

/** Places a dialog's `Dialog.Content`: a bottom sheet on a phone, centred from `sm` up. */
export const DIALOG_POSITION =
  "fixed inset-x-0 bottom-0 z-50 w-full max-h-dvh max-sm:overflow-y-auto sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2";

/**
 * Makes a dialog drawn by `Modal`, which centres its panel, the same sheet from
 * the bottom edge on a phone, above the home indicator. Pass it as the modal's
 * `className`.
 */
export const MODAL_PHONE_SHEET =
  "max-sm:mx-0 max-sm:max-w-none max-sm:self-end max-sm:rounded-b-none max-sm:safe-pb-0";

/**
 * Holds a dialog's action buttons: stuck to the bottom of the sheet while its
 * body scrolls, above the home indicator, and back in the flow from `sm` up.
 */
export const DIALOG_FOOTER =
  "sticky bottom-0 bg-[var(--surface)] max-sm:safe-pb-4 sm:static";

/**
 * A dialog's close button: the 24 px floor everywhere, 44 px on a coarse
 * pointer, where it is the sheet's primary way out (I-117 requirement 6.1;
 * WCAG 2.2 SC 2.5.5, https://www.w3.org/TR/WCAG22/#target-size-enhanced,
 * checked 2026-12-21).
 */
export const DIALOG_CLOSE_TARGET = `${MIN_TARGET_SIZE} [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11`;
