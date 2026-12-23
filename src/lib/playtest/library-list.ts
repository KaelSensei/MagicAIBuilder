/**
 * The library as the player reads it while searching it: one line per card name, in alphabetical
 * order, with the cards that have a basic land type in a section of their own (I-07,
 * US-07-14-01). The list says how many copies are left but nothing about their order.
 *
 * Context: playtest, between the engine and the UI. `LibraryPicker` lists the entries, and
 * `cardIdsToTake` turns the player's choice into the ids of the `putFromLibrary` command.
 * Not responsible for: moving the cards or shuffling (`engine/put-from-library.ts`), or
 * translating the names, which the caller passes in.
 *
 * @module playtest/library-list
 */

import type { DeckCard } from "@/lib/deck/types";
import { hasBasicLandType } from "@/lib/scryfall/type-line";

/** Every copy of one card still in the library. */
export interface LibraryEntry {
  /** The card's English name, which identifies the entry whatever the language. */
  readonly cardName: string;
  /** The name the player reads. */
  readonly name: string;
  /** The copies' ids, at least one. */
  readonly cardIds: readonly string[];
}

/** The library in its two sections, each in alphabetical order of the name shown. */
export interface LibraryList {
  /** Cards with a basic land type, basic or not (CR 305.6): what a fetch land finds. */
  readonly basicLandTypes: readonly LibraryEntry[];
  readonly otherCards: readonly LibraryEntry[];
}

/** How many copies the player chose of each card, by `LibraryEntry.cardName`. */
export type ChosenCopies = ReadonlyMap<string, number>;

/**
 * Lists the library by name.
 *
 * @param library - the cards still in the library, in any order
 * @param reader - `nameOf` gives the name the player reads, `locale` the alphabet it is sorted by
 */
export function listLibrary(
  library: readonly DeckCard[],
  reader: {
    readonly nameOf: (card: DeckCard) => string;
    readonly locale: string;
  }
): LibraryList {
  const copiesByName = new Map<string, DeckCard[]>();
  for (const card of library) {
    const copies = copiesByName.get(card.name);
    if (copies === undefined) copiesByName.set(card.name, [card]);
    else copies.push(card);
  }

  const basicLandTypes: LibraryEntry[] = [];
  const otherCards: LibraryEntry[] = [];
  for (const [cardName, copies] of copiesByName) {
    const [card] = copies;
    const section = hasBasicLandType(card.typeLine)
      ? basicLandTypes
      : otherCards;
    section.push({
      cardName,
      name: reader.nameOf(card),
      cardIds: copies.map((copy) => copy.id),
    });
  }

  const { compare } = new Intl.Collator(reader.locale);
  const byName = (left: LibraryEntry, right: LibraryEntry): number =>
    compare(left.name, right.name);
  return {
    basicLandTypes: basicLandTypes.toSorted(byName),
    otherCards: otherCards.toSorted(byName),
  };
}

/**
 * The ids of the copies to take: as many as chosen of each card, in the order the cards were
 * chosen. A chosen card the entries do not hold gives none.
 */
export function cardIdsToTake(
  entries: readonly LibraryEntry[],
  chosen: ChosenCopies
): readonly string[] {
  const idsByName = new Map(
    entries.map(({ cardName, cardIds }) => [cardName, cardIds])
  );
  return [...chosen].flatMap(
    ([cardName, count]) => idsByName.get(cardName)?.slice(0, count) ?? []
  );
}
