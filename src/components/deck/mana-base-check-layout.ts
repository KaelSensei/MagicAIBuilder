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
 * holds while the panel's code loads, so the blocks below it (Turn 1
 * and on) do not move when the panel replaces it (I-71 slice 7, QA finding 4).
 *
 * Measured on 2026-12-06 on a production build, Sources per colour included
 * with its demand tables folded (I-58 slice 3), on a three-colour deck of 100
 * cards (Korvold, Fae-Cursed King; 35 lands, two spells that can be lands,
 * 13 cheap ramp and draw cards named, three costs not in the table):
 * - in the Stats tab of a 390 px wide phone, 1,283 px in English and
 *   1,432 px in French;
 * - in the full-width Stats tab at 768 px (`md`), 828 px and 955 px;
 * - in the 280 px Stats column every desktop width has from `lg`, 1,811 px
 *   and 1,951 px.
 *
 * The stand-in holds the midpoint of each pair, so for that deck what follows
 * moves by at most 75 px on a phone, 64 px at 768 px and 70 px on a desktop,
 * in either language. From 391 to 767 px and from 769 to 1,023 px, the wider
 * Stats tab draws a shorter check than at the width its value was measured
 * at, so there the blocks below move up when the panel lands. A deck with
 * fewer colours, spells that can be lands or cards to name draws a shorter
 * check, and one with more a taller one; only the difference moves.
 *
 * Not measured again since: the partial sources, the lands that cannot be the
 * first land and each driver's Skip button (I-58 requirements 3.3, 3.5 and
 * 3.8) came after, so a deck that shows them draws a taller check than this.
 */
export const MANA_BASE_CHECK_MIN_HEIGHT =
  "min-h-[1357px] md:min-h-[891px] lg:min-h-[1881px]";
