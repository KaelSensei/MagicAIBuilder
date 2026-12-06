/**
 * The frame the Mana base check is drawn in (I-58 slice 3): the Stats panel's
 * section card and its small uppercase title.
 *
 * Deck building (ui). Shared by `ManaBaseCheckPanel` and by what
 * `ManaBaseCheckPanelSlot` shows in its place until the panel's code arrives,
 * so the stand-in keeps the panel's padding and title and the content below
 * does not move when the panel replaces it (I-71 slice 7).
 *
 * @module deck/mana-base-check-layout
 */

/** The class of the section card around the check. */
export const MANA_BASE_CHECK_FRAME =
  "rounded-lg bg-[var(--surface)] border border-[var(--border)] p-4";

/** The class of the check's title. */
export const MANA_BASE_CHECK_TITLE =
  "text-xs text-[var(--text-secondary)] uppercase tracking-wide mb-2";
