/**
 * Whether a deck treats a card as a Game Changer: one rule for the mark on its
 * row, in the builder and on the pages a reader opens, and for the notice when
 * the card joins the deck.
 *
 * Deck-building context, pure. The flag on the card comes from Wizards' list,
 * whatever the deck; the list only means something with the brackets. Pages
 * that are not about one deck read the flag itself.
 *
 * @module deck/game-changer-mark
 */
import { getFormatConfig } from "./formats";
import type { DeckCard } from "./types";

/**
 * Whether `card` counts as a Game Changer in a deck of this format. Wizards
 * describes the list and the brackets for Commander games only
 * (https://magic.wizards.com/en/formats/commander, read 2026-12-23).
 *
 * @param card - a card of the deck, in any zone
 * @param format - the deck's stored format
 * @returns false in a format without brackets (`hasBracketScoring`)
 */
export function isGameChangerInFormat(
  card: Pick<DeckCard, "isGameChanger">,
  format: string
): boolean {
  return card.isGameChanger && getFormatConfig(format).hasBracketScoring;
}
