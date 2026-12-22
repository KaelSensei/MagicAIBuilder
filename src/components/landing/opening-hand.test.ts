/**
 * The hero's hands: what is dealt, in what order, and what the line under the
 * hand counts.
 *
 * Solitary: pure functions, with the shuffle decided by the test.
 */
import { describe, expect, it } from "vitest";
import {
  dealHand,
  FIRST_HAND,
  HAND_POOL,
  HAND_SIZE,
  summarizeHand,
  type HandCard,
} from "./opening-hand";
import { SAMPLE_DECK } from "./sample-deck";

const SHUFFLES: readonly (readonly [string, () => number])[] = [
  ["takes the first card left", () => 0],
  ["takes the middle card left", () => 0.5],
  ["takes the last card left", () => 0.999999],
];

/** Where a card stands in a sorted hand: lands before every spell. */
function sortValue({ manaValue }: HandCard): number {
  return manaValue ?? -1;
}

describe("the pool", () => {
  it("holds twenty different cards, each from the deck the page shows", () => {
    const deckNames: ReadonlySet<string> = new Set(
      SAMPLE_DECK.flatMap(({ cards }) => cards.map(({ name }) => name))
    );

    expect(HAND_POOL).toHaveLength(20);
    expect(new Set(HAND_POOL.map(({ id }) => id)).size).toBe(20);
    expect(HAND_POOL.filter(({ name }) => !deckNames.has(name))).toEqual([]);
  });
});

describe("dealHand", () => {
  it.each(SHUFFLES)(
    "deals seven different cards of the pool when the shuffle %s",
    (_shuffle, random) => {
      const hand = dealHand(random);

      expect(hand).toHaveLength(HAND_SIZE);
      expect(new Set(hand.map(({ id }) => id)).size).toBe(HAND_SIZE);
      expect(hand.filter((card) => !HAND_POOL.includes(card))).toEqual([]);
    }
  );

  it.each(SHUFFLES)(
    "sorts the hand as a player does, lands then cheapest, when the shuffle %s",
    (_shuffle, random) => {
      const values = dealHand(random).map(sortValue);

      expect(values).toEqual(values.toSorted((a, b) => a - b));
    }
  );

  it("leaves the pool as it was, so the next deal starts from all twenty", () => {
    const before = HAND_POOL.map(({ id }) => id);

    dealHand(() => 0.5);

    expect(HAND_POOL.map(({ id }) => id)).toEqual(before);
  });
});

describe("summarizeHand", () => {
  it("counts the served hand as three lands and four spells, 2.75 on average", () => {
    expect(summarizeHand(FIRST_HAND)).toEqual({
      lands: 3,
      spells: 4,
      averageManaValue: 2.75,
    });
  });

  it("averages to 0 in a hand of lands, where there is no spell to divide by", () => {
    const lands = HAND_POOL.filter(({ manaValue }) => manaValue === null).slice(
      0,
      HAND_SIZE
    );

    expect(summarizeHand(lands)).toEqual({
      lands: 7,
      spells: 0,
      averageManaValue: 0,
    });
  });
});
