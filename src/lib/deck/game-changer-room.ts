/**
 * Whether a deck has room for one more Game Changer at a target bracket (I-76 requirement 4.1).
 *
 * Format-rules context (still under `lib/deck`, see architecture.md), pure. It reads deck rows only,
 * so the server asks it about a card from Scryfall (`legal-candidate.ts`) and the completion page
 * about a card the player swaps in. Not responsible for the other rules of a candidate.
 *
 * @module deck/game-changer-room
 */
import {
  BRACKET_DEFINITIONS,
  type BracketLevel,
} from "@/lib/constants/brackets";
import { permanentFastManaIn } from "./bracket-floor";
import { playedDeckCards } from "./played-deck-cards";
import type { Deck, DeckCard } from "./types";

/**
 * The limit that keeps the card out.
 *
 * - `gameChangerLimit`: the deck holds the `limit` Game Changers of its target bracket, or more.
 * - `permanentFastManaLimit`: the same for the Permanent Fast Mana among them.
 */
export interface GameChangerRefusal {
  readonly rule: "gameChangerLimit" | "permanentFastManaLimit";
  readonly limit: number;
}

/**
 * @param card - the card to add, with its current Game Changer mark
 * @param deck - the deck it would join, without it
 * @param bracket - the target bracket
 * @returns the limit reached, or null when the card is no Game Changer or there is room
 */
export function gameChangerRefusal(
  card: Pick<DeckCard, "name" | "isGameChanger">,
  deck: Pick<Deck, "commander" | "partner" | "cards">,
  bracket: BracketLevel
): GameChangerRefusal | null {
  if (!card.isGameChanger) return null;
  const { maxGameChangers, maxPermanentFastMana } =
    BRACKET_DEFINITIONS[bracket];
  const changers = playedDeckCards(deck).filter((row) => row.isGameChanger);
  if (changers.length >= maxGameChangers) {
    return { rule: "gameChangerLimit", limit: maxGameChangers };
  }
  const isFastMana = permanentFastManaIn([card.name]).length > 0;
  const fastManaHeld = permanentFastManaIn(changers.map(({ name }) => name));
  return isFastMana && fastManaHeld.length >= maxPermanentFastMana
    ? { rule: "permanentFastManaLimit", limit: maxPermanentFastMana }
    : null;
}
