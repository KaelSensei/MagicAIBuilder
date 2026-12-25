/**
 * The look of an icon button at the end of a deck card row in the editor's
 * list view: its reveal and its target size.
 *
 * Deck-building context. `CardListItem` draws the row's move and remove
 * buttons with these classes, and its controls (`CardRowActions` and its
 * quantity stepper's − and +, `CardRowMoreMenu`, the note button of
 * `CardNoteInline`) share them, so every icon button of one row appears and
 * measures the same. The row's "Why this card is in the deck" button is always
 * shown, so it takes the size without the reveal, as do the always-shown
 * Ignore, Add and Cut buttons of the AI suggestions panel's rows
 * (`AISuggestionsPanel`), drawn round. The Edit button
 * of the description's header row (`DeckDescriptionEditor`) takes them too, as
 * the other icon button of the editor that a row's hover reveals.
 *
 * Why they look the way they do:
 * - A button shows on hover, on keyboard focus and on screens without hover,
 *   where a control revealed by hover alone never appears (WCAG 2.2 SC 2.4.7,
 *   https://www.w3.org/TR/WCAG22/#focus-visible, read 2026-12-01).
 * - It is 24 px square, above the 24 px of SC 2.5.8
 *   (https://www.w3.org/TR/WCAG22/#target-size-minimum, read 2026-12-01),
 *   and 32 px on a touch screen, as the editor's other remove buttons
 *   (#2018, #2021, #2025).
 *
 * @module card/row-icon-button
 */
import { cn } from "@/components/ui/utils";

/**
 * The box of a row icon button, apart from how it is revealed: 24 px square,
 * and 32 px on a touch screen, with its icon centred.
 */
export const ROW_ICON_BUTTON_SIZE_CLASS =
  "flex h-6 w-6 shrink-0 items-center justify-center rounded [@media(hover:none)]:h-8 [@media(hover:none)]:w-8";

/**
 * Put on a deck card row, makes every control in it a 44 px target on a touch
 * screen that stacks its rows (I-117 requirement 6.1). A wider one keeps the 32 px of
 * {@link ROW_ICON_BUTTON_SIZE_CLASS}: there the row holds all its buttons on
 * one line, beside the builder's other panels.
 */
export const PHONE_ROW_TARGETS_CLASS =
  "stacked-row:[@media(pointer:coarse)]:[&_:is(button,summary,select)]:min-h-11 stacked-row:[@media(pointer:coarse)]:[&_:is(button,summary)]:min-w-11";

/**
 * A row icon button: hidden at rest, shown on keyboard focus and on screens
 * without hover, 24 px and 32 px on touch. The caller adds how the row's
 * hover reveals it and the button's hover colours.
 */
export const ROW_ICON_BUTTON_CLASS = `${ROW_ICON_BUTTON_SIZE_CLASS} opacity-0 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity text-[var(--text-secondary)]`;

/**
 * A row icon button that is dimmed while the row is hovered and full under
 * the pointer, for the row's secondary actions.
 */
export const DIMMED_ROW_ICON_BUTTON_CLASS = cn(
  ROW_ICON_BUTTON_CLASS,
  "group-hover:opacity-60 hover:!opacity-100"
);
