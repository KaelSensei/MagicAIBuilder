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

/**
 * The height a Commander deck's check takes once drawn, which its stand-in
 * holds while the panel's code loads, so the blocks below it (Mana Alignment
 * and on) do not move when the panel replaces it (I-71 slice 7, QA finding 4).
 *
 * Measured on 2026-12-06 on a production build, with the QA guest deck
 * (Teferi, Hero of Dominaria, 20 cards): in the Stats tab of a 390 px wide
 * phone, 627 px in English and 703 px in French; in the 280 px Stats column
 * every desktop width has from `lg`, 867 px and 922 px. The stand-in holds
 * the midpoint of each pair, so for that deck what follows moves by at most
 * 38 px on a phone and 28 px on a desktop, in either language. A deck with
 * more spells that can be lands, or more cheap ramp and draw to name, draws
 * a taller check; only the difference moves.
 */
export const MANA_BASE_CHECK_MIN_HEIGHT = "min-h-[665px] lg:min-h-[895px]";
