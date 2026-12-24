/**
 * Whether a deck treats a card as a Game Changer: one rule for the mark on its
 * row, in the builder and on the pages a reader opens, for the notice when the
 * card joins the deck, for the deck's filter, and for the facts under an AI
 * suggestion.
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
 * Whether the Game Changers list means something in a deck of this format.
 * Wizards describes the list and the brackets for Commander games only
 * (https://magic.wizards.com/en/formats/commander, read 2026-12-23).
 *
 * @param format - the deck's stored format; an unknown one reads as Commander
 * @returns false in a format without brackets (`hasBracketScoring`)
 */
export function formatReadsGameChangers(format: string): boolean {
  return getFormatConfig(format).hasBracketScoring;
}

/**
 * Whether `card` counts as a Game Changer in a deck of this format.
 *
 * @param card - a card of the deck, in any zone
 * @param format - the deck's stored format
 * @returns false in a format without brackets (`hasBracketScoring`)
 */
export function isGameChangerInFormat(
  card: Pick<DeckCard, "isGameChanger">,
  format: string
): boolean {
  return card.isGameChanger && formatReadsGameChangers(format);
}
