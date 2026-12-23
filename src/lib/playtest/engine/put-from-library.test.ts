/**
 * The put-from-library command through the reducer: the player searches their library, as a tutor
 * tells them to (CR 701.23a), and puts the cards they found onto the battlefield or into their
 * hand, as one undo step with one log line. The library is shuffled only when the player asks
 * (I-07, US-07-14-01).
 *
 * The game is dealt in deck order (a random source that never swaps) so every zone is known;
 * the shuffle itself then reads a seeded source, so the new order is fixed by the seed.
 */

import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { seededRandom } from "@/test/seeded-random";
import {
  applyMulligan,
  createPlaytestState,
  reducePlaytest,
  type PlaytestCommandDeps,
  type PlaytestEngine,
  type RandomSource,
} from "@/lib/playtest/engine";
import { summarizeActionLog } from "@/lib/playtest/action-log-export";
import { gameWithoutMoves } from "@/lib/playtest/testing/game-without-moves";

// ─── Fixtures ─────────────────────────────────────────────────────────────
const GAME_START = Date.UTC(2026, 11, 22, 10, 0, 0);

/** Always picks the last index, so the Fisher–Yates shuffle swaps nothing. */
const inDeckOrder: RandomSource = {
  intBelow: (upperExclusive) => upperExclusive - 1,
};

function depsWith(random: RandomSource): PlaytestCommandDeps {
  return {
    random,
    clock: { now: () => GAME_START },
    newId: () => "fixed",
  };
}

/** Cards 1 to 7 are the opening hand; 8 to 20 are the library, top card first. */
const DECK = Array.from({ length: 20 }, (_, index) =>
  aDeckCard({ id: `c${index + 1}`, name: `Card ${index + 1}` })
);

function dealtGame(): PlaytestEngine {
  return createPlaytestState(
    DECK,
    { multiplayer: false, firstMulliganFree: false },
    depsWith(inDeckOrder)
  );
}

function put(
  state: PlaytestEngine,
  cardIds: readonly string[],
  shuffle = false
): PlaytestEngine {
  return reducePlaytest(
    state,
    { type: "putFromLibrary", cardIds, to: "battlefield", shuffle },
    depsWith(seededRandom(7))
  );
}

function takeIntoHand(
  state: PlaytestEngine,
  cardIds: readonly string[],
  shuffle = false
): PlaytestEngine {
  return reducePlaytest(
    state,
    { type: "putFromLibrary", cardIds, to: "hand", shuffle },
    depsWith(seededRandom(7))
  );
}

const ids = (cards: readonly { readonly id: string }[]): string[] =>
  cards.map((card) => card.id);

const without = (cardIds: readonly string[], gone: readonly string[]) =>
  cardIds.filter((id) => !gone.includes(id));

// ─── Scenarios ────────────────────────────────────────────────────────────
describe("putting cards from the library onto the battlefield (CR 701.23a)", () => {
  it("moves only the chosen card, untapped and without counters, and keeps the library's order", () => {
    const before = dealtGame();

    const after = put(before, ["c12"]);

    expect(after.battlefield).toEqual([
      expect.objectContaining({ id: "c12", tapped: false, counters: 0 }),
    ]);
    expect(ids(after.library)).toEqual(without(ids(before.library), ["c12"]));
    expect(after.hand).toEqual(before.hand);
    expect(after.graveyard).toEqual(before.graveyard);
    expect(after.exile).toEqual(before.exile);
  });

  it("adds several cards after the permanents already in play, in the order chosen", () => {
    const withPermanent = put(dealtGame(), ["c9"]);

    const after = put(withPermanent, ["c15", "c10"]);

    expect(ids(after.battlefield)).toEqual(["c9", "c15", "c10"]);
    expect(after.library).toHaveLength(withPermanent.library.length - 2);
  });

  it("shuffles what is left of the library when the player asks (CR 701.24a)", () => {
    const before = dealtGame();

    const after = put(before, ["c12"], true);

    const left = without(ids(before.library), ["c12"]);
    expect(ids(after.library)).not.toEqual(left);
    expect([...ids(after.library)].sort()).toEqual([...left].sort());
    expect(ids(after.battlefield)).toEqual(["c12"]);
  });

  it.each([
    { shuffle: false, key: "putFromLibrary" },
    { shuffle: true, key: "putFromLibraryAndShuffled" },
  ])(
    "is one undo step with one line naming the cards ($key)",
    ({ shuffle, key }) => {
      const before = dealtGame();

      const after = put(before, ["c12", "c8"], shuffle);

      expect(after.actionLog).toHaveLength(before.actionLog.length + 1);
      expect(after.actionLog.at(-1)?.message).toEqual({
        key,
        params: { cards: ["Card 12", "Card 8"], to: "battlefield" },
      });
      expect(after.history).toHaveLength(before.history.length + 1);
      expect(gameWithoutMoves(reducePlaytest(after, { type: "undo" }))).toEqual(
        gameWithoutMoves(before)
      );
    }
  );

  it("counts every card it moved as seen in the turn's evidence", () => {
    const after = put(dealtGame(), ["c12", "c8", "c9"]);

    expect(summarizeActionLog(after.actionLog)).toEqual([
      expect.objectContaining({ cardsSeen: 3, draws: 0 }),
    ]);
  });

  it.each([
    { why: "no card is chosen", cardIds: [] },
    { why: "one card is not in the library", cardIds: ["c12", "c1"] },
    { why: "a card is chosen twice", cardIds: ["c12", "c12"] },
  ])("changes nothing when $why, even with a shuffle", ({ cardIds }) => {
    const before = dealtGame();

    expect(put(before, cardIds, true)).toBe(before);
  });

  it("waits while a mulligan waits for its bottom cards (CR 103.5)", () => {
    const choosing = applyMulligan(dealtGame(), depsWith(inDeckOrder));
    const [top] = ids(choosing.library);

    expect(top).toBeDefined();
    expect(put(choosing, top === undefined ? [] : [top])).toBe(choosing);
  });
});

describe("putting cards from the library into the hand (CR 701.23a)", () => {
  it("adds the chosen cards after the hand, in the order chosen, and keeps the library's order", () => {
    const before = dealtGame();

    const after = takeIntoHand(before, ["c15", "c10"]);

    expect(ids(after.hand)).toEqual([...ids(before.hand), "c15", "c10"]);
    expect(ids(after.library)).toEqual(
      without(ids(before.library), ["c15", "c10"])
    );
    expect(after.battlefield).toEqual(before.battlefield);
  });

  it("shuffles only what is left of the library when the player asks (CR 701.24a)", () => {
    const before = dealtGame();

    const after = takeIntoHand(before, ["c12"], true);

    const left = without(ids(before.library), ["c12"]);
    expect(ids(after.library)).not.toEqual(left);
    expect([...ids(after.library)].sort()).toEqual([...left].sort());
    expect(ids(after.hand).at(-1)).toBe("c12");
  });

  it.each([
    { shuffle: false, key: "putFromLibrary" },
    { shuffle: true, key: "putFromLibraryAndShuffled" },
  ])(
    "is one undo step with one line naming the cards and the hand ($key)",
    ({ shuffle, key }) => {
      const before = dealtGame();

      const after = takeIntoHand(before, ["c12", "c8"], shuffle);

      expect(after.actionLog).toHaveLength(before.actionLog.length + 1);
      expect(after.actionLog.at(-1)?.message).toEqual({
        key,
        params: { cards: ["Card 12", "Card 8"], to: "hand" },
      });
      expect(gameWithoutMoves(reducePlaytest(after, { type: "undo" }))).toEqual(
        gameWithoutMoves(before)
      );
    }
  );

  // CR 121.5: cards an effect puts into the hand without the word "draw" are not drawn.
  it("counts the cards as seen, not as drawn", () => {
    const after = takeIntoHand(dealtGame(), ["c12", "c8"]);

    expect(summarizeActionLog(after.actionLog)).toEqual([
      expect.objectContaining({ cardsSeen: 2, draws: 0 }),
    ]);
  });
});
