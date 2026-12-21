/**
 * Shared layout classes for the Radix dialogs that do not go through `Modal`.
 *
 * The import, bulk edit, shopping list and proxy export dialogs each own their
 * width, padding and look; what they share is where they sit on the screen.
 */

/** Places a dialog's `Dialog.Content`: centred in the viewport, above the overlay. */
export const DIALOG_POSITION =
  "fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2";
