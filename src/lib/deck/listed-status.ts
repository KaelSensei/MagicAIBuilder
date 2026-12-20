/**
 * Marks a card as a Game Changer or as banned on its way into the open deck
 * (I-48 requirement 2.2).
 *
 * Deck building, pure. The builder reads both lists from Scryfall after it opens, so a card can be
 * added before them. Not responsible for a deck read back from the database:
 * `withCurrentCommanderStatus` (format-rules) corrects its rows.
 *
 * @module deck/listed-status
 */
import type { Deck, DeckCard } from "./types";

/** What the deck store knows when a card enters the open deck. */
export interface OpenDeckLists {
  readonly activeDeckId: string | null;
  readonly decks: Readonly<Record<string, Pick<Deck, "format">>>;
  /** Empty until the list arrives: Commander always has Game Changers. */
  readonly gameChangerNames: ReadonlySet<string>;
  /** The names banned in the open deck's format; empty until they arrive, or when it bans none. */
  readonly bannedNames: ReadonlySet<string>;
}

/**
 * The card with the status the lists give it. A list that has not arrived leaves the mark Scryfall
 * put on the card itself (`makeDeckCard`). That ban mark is Commander's, so a deck of another
 * format does not take it.
 *
 * @param card - the card about to enter the deck
 * @param lists - the open deck and the names the builder holds
 */
export function withListedStatus(
  card: DeckCard,
  { activeDeckId, decks, gameChangerNames, bannedNames }: OpenDeckLists
): DeckCard {
  const isCommanderDeck =
    activeDeckId !== null && decks[activeDeckId]?.format === "commander";
  return {
    ...card,
    isGameChanger: isListed(gameChangerNames, card.name) ?? card.isGameChanger,
    isBanned:
      isListed(bannedNames, card.name) ?? (isCommanderDeck && card.isBanned),
  };
}

/** Whether the list holds the name, or undefined while the list is empty. */
function isListed(
  names: ReadonlySet<string>,
  name: string
): boolean | undefined {
  return names.size === 0 ? undefined : names.has(name);
}
