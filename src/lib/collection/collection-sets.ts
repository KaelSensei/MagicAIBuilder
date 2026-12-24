/**
 * The sets the player owns cards of, and the filter that shows one of them
 * (I-06).
 *
 * Collection context, pure. A collection row stores its printing's id and not
 * its set, so these rules read the sets from {@link PrintingSets}, which the
 * page fills from the card catalog when the player asks for it
 * (`printing-sets-reader.ts`).
 *
 * @module collection/collection-sets
 */
import type { CollectionCard } from "./types";

/** A Magic set. */
export interface CardSet {
  /** Scryfall's code, lower-cased: `mh2`. */
  readonly code: string;
  readonly name: string;
}

/**
 * The set of each printing read so far, by the printing's Scryfall id; `null`
 * for a printing the catalog knows no set of. An absent printing was not read.
 */
export type PrintingSets = ReadonlyMap<string, CardSet | null>;

/** A set, with the copies of its cards in the collection, foils included. */
export interface OwnedSet extends CardSet {
  readonly copies: number;
}

/** The collection by set. No copy is left out in silence. */
export interface OwnedSets {
  /** By name. */
  readonly sets: readonly OwnedSet[];
  /** Copies of printings the catalog knows no set of. */
  readonly unknownCopies: number;
  /** Copies of printings whose set was not read yet. */
  readonly unreadCopies: number;
}

/** The set the page shows alone. */
export interface ChosenSet extends CardSet {
  /** The Scryfall ids of the printings known to be of this set. */
  readonly printings: ReadonlySet<string>;
}

const SET_NAMES = new Intl.Collator();

/** Counts the copies of each set. */
export function ownedSets(
  rows: readonly CollectionCard[],
  known: PrintingSets
): OwnedSets {
  const byCode = new Map<string, OwnedSet>();
  let unknownCopies = 0;
  let unreadCopies = 0;
  for (const { scryfallId, quantity } of rows) {
    const set = known.get(scryfallId);
    if (set === undefined) unreadCopies += quantity;
    else if (set === null) unknownCopies += quantity;
    else {
      const copies = (byCode.get(set.code)?.copies ?? 0) + quantity;
      byCode.set(set.code, { ...set, copies });
    }
  }
  const sets = [...byCode.values()].sort((a, b) =>
    SET_NAMES.compare(a.name, b.name)
  );
  return { sets, unknownCopies, unreadCopies };
}

/**
 * @param words - part of a set's name, or the start of its code, as typed
 * @returns the sets that match, in their order, the one with exactly that code first
 */
export function matchingSets(
  sets: readonly OwnedSet[],
  words: string
): readonly OwnedSet[] {
  const wanted = words.trim().toLowerCase();
  const matches = sets.filter(
    ({ code, name }) =>
      code.startsWith(wanted) || name.toLowerCase().includes(wanted)
  );
  return [
    ...matches.filter(({ code }) => code === wanted),
    ...matches.filter(({ code }) => code !== wanted),
  ];
}

/** @returns the ids of the owned printings whose set was not read, each once */
export function printingsToRead(
  rows: readonly CollectionCard[],
  known: PrintingSets
): readonly string[] {
  const ids = new Set(rows.map((row) => row.scryfallId));
  return [...ids].filter((id) => !known.has(id));
}

/** Makes the filter of one set from the printings read so far. */
export function chooseSet(
  { code, name }: CardSet,
  known: PrintingSets
): ChosenSet {
  const printings = new Set<string>();
  for (const [id, set] of known) {
    if (set?.code === code) printings.add(id);
  }
  return { code, name, printings };
}

/**
 * Takes in the printings read since the set was chosen, such as a card just added.
 *
 * @returns the same object when none of them is of this set, so the page does
 *   not arrange its cards again
 */
export function withPrintingsOf(
  chosen: ChosenSet,
  known: PrintingSets
): ChosenSet {
  const since = chooseSet(chosen, known);
  const isNew = [...since.printings].some((id) => !chosen.printings.has(id));
  return isNew ? since : chosen;
}
