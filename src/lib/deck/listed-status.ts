/**
 * Marks a deck card as a Game Changer or as banned from the two lists the builder reads
 * (I-48 requirement 2.2).
 *
 * Deck building, pure. The lists arrive from Scryfall after the builder opens, so a card can be
 * added before them. Not responsible for a deck read back from the database:
 * `withCurrentCommanderStatus` (format-rules) corrects its rows.
 *
 * @module deck/listed-status
 */
import type { DeckCard } from "./types";

/** The names on each list. An empty set means the list has not arrived yet: neither is ever empty. */
export interface CommanderStatusLists {
  readonly gameChangerNames: ReadonlySet<string>;
  readonly bannedNames: ReadonlySet<string>;
}

/**
 * The card with the status the lists give it. A list that has not arrived leaves the mark Scryfall
 * put on the card itself (`makeDeckCard`).
 *
 * @param card - the card about to enter the deck
 * @param lists - the names the builder holds
 */
export function withListedStatus(
  card: DeckCard,
  { gameChangerNames, bannedNames }: CommanderStatusLists
): DeckCard {
  return {
    ...card,
    isGameChanger: isListed(gameChangerNames, card.name) ?? card.isGameChanger,
    isBanned: isListed(bannedNames, card.name) ?? card.isBanned,
  };
}

/** Whether the list holds the name, or undefined while the list has not arrived. */
function isListed(
  names: ReadonlySet<string>,
  name: string
): boolean | undefined {
  return names.size === 0 ? undefined : names.has(name);
}
