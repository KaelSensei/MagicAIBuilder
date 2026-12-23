/**
 * The cards a decklist heads as its commanders, once the deck's format has none.
 *
 * Deck building, pure. CR 903.3 gives a commander to the Commander variants only, so in Standard,
 * Pioneer, Modern, Legacy, Vintage and Pauper a Commander or Partner heading names cards of the
 * main deck. The text import and Bulk Edit read a parsed list through here. Not responsible for a
 * commander the deck itself holds in such a format (`leftover-commander.ts`).
 *
 * @module deck/decklist-command-zone
 */
import { getFormatConfig, type DeckFormat } from "./formats";
import type { CommandZoneSlot, ImportResult } from "./import";

/** The two slots a commander fills; CR 702.139a: a companion is no commander. */
const COMMANDER_SLOTS = ["commander", "partner"] as const;

/**
 * A parsed decklist as its deck's format reads it.
 *
 * @param parsed - the decklist as the text parser read it; it is not changed
 * @param format - the deck's format
 * @returns `parsed` itself in a format with a commander; else the list with both commander slots
 *   empty and their cards first in the main deck, one copy each, in the printing they name
 */
export function decklistAsItsFormatReadsIt<
  List extends Pick<
    ImportResult,
    CommandZoneSlot | "commandZonePrintings" | "cards"
  >,
>(parsed: List, format: DeckFormat): List {
  if (getFormatConfig(format).hasCommander) return parsed;
  const { commandZonePrintings: printings } = parsed;
  const headed = COMMANDER_SLOTS.flatMap((slot) => {
    const name = parsed[slot];
    if (name === null) return [];
    const printing = printings?.[slot];
    return [{ name, quantity: 1, ...(printing && { printing }) }];
  });
  return {
    ...parsed,
    commander: null,
    partner: null,
    commandZonePrintings: printings?.companion && {
      companion: printings.companion,
    },
    cards: [...headed, ...parsed.cards],
  };
}
