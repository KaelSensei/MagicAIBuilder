/**
 * How many copies each zone of the open deck holds, and how many of them the
 * in-deck filter keeps (I-37 slice 6): the zone tabs and the filter bar say the
 * same figures.
 *
 * Deck building, pure.
 *
 * @module deck/zone-tally
 */
import { copiesOf } from "./counted-copies";
import type { DeckCardMatcher } from "./deck-view-filter";
import type { DeckCard, DeckZone } from "./types";

/** The zones, in the order of their tabs. */
export const ZONES_IN_TAB_ORDER: readonly DeckZone[] = [
  "main",
  "sideboard",
  "maybeboard",
];

/** The copies of one zone. */
export interface ZoneCopies {
  /** Those the filter keeps: all of them while it is off. */
  readonly shown: number;
  readonly total: number;
}

/** The copies of every zone. */
export type ZoneTally = Readonly<Record<DeckZone, ZoneCopies>>;

/**
 * Counts the copies of each zone.
 *
 * @param cards - the deck's rows, every zone
 * @param commandZone - the commander and the partner. The main deck counts each
 *   once: they are part of the deck's cards (CR 903.5a)
 * @param matches - the filter's test
 */
export function tallyZones(
  cards: readonly DeckCard[],
  commandZone: readonly DeckCard[],
  matches: DeckCardMatcher
): ZoneTally {
  const copiesIn = (zone: DeckZone): ZoneCopies => {
    const rows = cards.filter((card) => card.zone === zone);
    return { shown: copiesOf(rows.filter(matches)), total: copiesOf(rows) };
  };
  const main = copiesIn("main");
  return {
    main: {
      shown: main.shown + commandZone.filter(matches).length,
      total: main.total + commandZone.length,
    },
    sideboard: copiesIn("sideboard"),
    maybeboard: copiesIn("maybeboard"),
  };
}
