/**
 * Which decks of a player are nearly the same deck kept twice, so that one could be a build of the
 * other (I-55 2.4).
 *
 * Deck building, pure.
 *
 * Two decks are compared when they have the same format and the same commander, or the same two
 * partners in either order. A deck without a commander is compared with none. Their share is:
 *
 *   the copies both main decks hold, card by card / the cards of the larger of the two main decks
 *
 * - Copies count, not names: 9 Forests against 7 share 7 cards.
 * - Basic lands count, as any card of the main deck: another mana base is a real difference.
 * - The larger deck is the measure, so the share holds for both decks, and an unfinished draft is
 *   no copy of the finished deck.
 * - The command zone, the sideboard and Considering do not count, nor does the printing of a card.
 *
 * Cost: linear in the cards read, then one lookup for each card of one deck in each pair of decks
 * led alike. Only decks led alike are compared, so a library of many commanders costs little; when
 * they all have the same one, 300 decks make 44,850 pairs, about 3 million lookups. The caller
 * bounds the number of decks.
 *
 * @module deck/builds/near-duplicates
 */
import {
  commandSlotOf,
  type CommandSlotFlags,
} from "@/lib/deck/bulk-edit-command-zone";
import { normalizeImportedName } from "@/lib/scryfall/name-index";

/** The smallest share of two near duplicates, in percent (I-55 2.4). */
export const NEAR_DUPLICATE_PERCENT = 80;

/** A deck, and who leads it. */
export interface LedDeck {
  readonly id: string;
  readonly name: string;
  readonly format: string;
  /** The commander and the partner, in any order; empty for a deck without a commander. */
  readonly commanders: readonly string[];
}

/** What the comparison reads of a deck row. */
export interface MainDeckRow extends CommandSlotFlags {
  readonly name: string;
  readonly quantity: number;
  readonly zone: string;
}

/** The main deck of a deck: its cards, and the copies of each. */
export interface MainDeckCopies {
  /** Every copy. */
  readonly size: number;
  /** By normalised card name. */
  readonly byName: ReadonlyMap<string, number>;
}

/** Two decks that share at least {@link NEAR_DUPLICATE_PERCENT} of their main decks. */
export interface NearDuplicatePair {
  /** In the order the decks were given. */
  readonly decks: readonly [LedDeck, LedDeck];
  /** The copies both main decks hold. */
  readonly sharedCopies: number;
  /** The cards of the larger main deck. */
  readonly largerSize: number;
}

/** @returns the decks of each format and command zone that several decks have, in the order given */
export function decksLedAlike(
  decks: readonly LedDeck[]
): readonly (readonly LedDeck[])[] {
  const groups = new Map<string, LedDeck[]>();
  for (const deck of decks) {
    if (deck.commanders.length === 0) continue;
    const leaders = deck.commanders.map(normalizeImportedName).toSorted();
    const key = JSON.stringify([deck.format, ...leaders]);
    const group = groups.get(key);
    if (group) group.push(deck);
    else groups.set(key, [deck]);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}

/** @param rows - rows of one deck, of any zone */
export function mainDeckCopies(rows: readonly MainDeckRow[]): MainDeckCopies {
  const byName = new Map<string, number>();
  let size = 0;
  for (const row of rows) {
    if (row.zone !== "main" || commandSlotOf(row) !== null) continue;
    const name = normalizeImportedName(row.name);
    byName.set(name, (byName.get(name) ?? 0) + row.quantity);
    size += row.quantity;
  }
  return { size, byName };
}

/**
 * @param groups - from {@link decksLedAlike}
 * @param copiesOf - each deck's main deck, by deck id; a deck without one is left out
 * @returns the near duplicates, the closest first
 */
export const nearDuplicatePairs = (
  groups: readonly (readonly LedDeck[])[],
  copiesOf: ReadonlyMap<string, MainDeckCopies>
): readonly NearDuplicatePair[] =>
  groups
    .flatMap((group) => pairsIn(group, copiesOf))
    .toSorted(
      (left, right) =>
        right.sharedCopies * left.largerSize -
        left.sharedCopies * right.largerSize
    );

/** @returns the share to show, rounded down: "100%" is said of the same cards only */
export const sharePercent = ({
  sharedCopies,
  largerSize,
}: NearDuplicatePair): number => Math.floor((100 * sharedCopies) / largerSize);

function pairsIn(
  group: readonly LedDeck[],
  copiesOf: ReadonlyMap<string, MainDeckCopies>
): readonly NearDuplicatePair[] {
  const held = group.flatMap((deck) => {
    const copies = copiesOf.get(deck.id);
    // Two empty main decks share nothing: no share can be given of no card.
    return copies && copies.size > 0 ? [{ deck, copies }] : [];
  });
  return held.flatMap((first, index) =>
    held.slice(index + 1).flatMap((second) => {
      const pair: NearDuplicatePair = {
        decks: [first.deck, second.deck],
        sharedCopies: copiesInBoth(first.copies, second.copies),
        largerSize: Math.max(first.copies.size, second.copies.size),
      };
      return isNearDuplicate(pair) ? [pair] : [];
    })
  );
}

/** In whole numbers: a share of exactly 80% is never lost to a rounding. */
const isNearDuplicate = ({ sharedCopies, largerSize }: NearDuplicatePair) =>
  100 * sharedCopies >= NEAR_DUPLICATE_PERCENT * largerSize;

function copiesInBoth(first: MainDeckCopies, second: MainDeckCopies): number {
  let shared = 0;
  for (const [name, copies] of first.byName) {
    shared += Math.min(copies, second.byName.get(name) ?? 0);
  }
  return shared;
}
