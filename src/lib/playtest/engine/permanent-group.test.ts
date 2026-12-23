/**
 * The two group commands through the reducer: the player acts on several permanents at once
 * (I-07, US-07-115), to tap or untap an attack force or to clear a board. Each group action is
 * one undo step with one log line that names the permanents it changed.
 *
 * The game is dealt in deck order (a random source that never swaps) so every zone is known.
 */

import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import {
  applyMulligan,
  createPlaytestState,
  reducePlaytest,
  type PlaytestCommand,
  type PlaytestCommandDeps,
  type PlaytestEngine,
} from "@/lib/playtest/engine";
import { gameWithoutMoves } from "@/lib/playtest/testing/game-without-moves";

// ─── Fixtures ─────────────────────────────────────────────────────────────
const GAME_START = Date.UTC(2026, 11, 22, 10, 0, 0);

/** The random source always picks the last index, so the Fisher–Yates shuffle swaps nothing. */
const deps: PlaytestCommandDeps = {
  random: { intBelow: (upperExclusive) => upperExclusive - 1 },
  clock: { now: () => GAME_START },
  newId: () => "fixed",
};

const DECK = Array.from({ length: 20 }, (_, index) =>
  aDeckCard({ id: `c${index + 1}`, name: `Card ${index + 1}` })
);

const play = (
  state: PlaytestEngine,
  ...commands: readonly PlaytestCommand[]
): PlaytestEngine =>
  commands.reduce(
    (current, command) => reducePlaytest(current, command, deps),
    state
  );

const castFromHand = (cardId: string): PlaytestCommand => ({
  type: "moveToZone",
  cardId,
  from: "hand",
  to: "battlefield",
});

/** Cards 1 to 3 on the battlefield, card 2 tapped with a counter; 4 to 7 in the hand. */
function boardOfThree(): PlaytestEngine {
  const dealt = createPlaytestState(
    DECK,
    { multiplayer: false, firstMulliganFree: false },
    deps
  );
  return play(
    dealt,
    castFromHand("c1"),
    castFromHand("c2"),
    castFromHand("c3"),
    { type: "tap", cardId: "c2" },
    { type: "addCounter", cardId: "c2", amount: 1 }
  );
}

const ids = (cards: readonly { readonly id: string }[]): string[] =>
  cards.map((card) => card.id);

const tappedIds = (state: PlaytestEngine): string[] =>
  ids(state.battlefield.filter((card) => card.tapped));

// ─── Tap and untap ────────────────────────────────────────────────────────
describe("tapping several permanents at once (CR 701.26a)", () => {
  it("taps every chosen permanent and leaves the others as they are", () => {
    const before = boardOfThree();

    const after = play(before, {
      type: "setTapped",
      cardIds: ["c1", "c3"],
      tapped: true,
    });

    expect(tappedIds(after)).toEqual(["c1", "c2", "c3"]);
    expect(ids(after.battlefield)).toEqual(["c1", "c2", "c3"]);
    expect(after.battlefield[1]).toBe(before.battlefield[1]);
  });

  it("untaps the chosen permanents only (CR 701.26b)", () => {
    const allTapped = play(boardOfThree(), {
      type: "setTapped",
      cardIds: ["c1", "c3"],
      tapped: true,
    });

    const after = play(allTapped, {
      type: "setTapped",
      cardIds: ["c1", "c2"],
      tapped: false,
    });

    expect(tappedIds(after)).toEqual(["c3"]);
  });

  it("names in its one log line only the permanents it turned, and undo leaves them turned", () => {
    const before = boardOfThree();

    const after = play(before, {
      type: "setTapped",
      cardIds: ["c3", "c2", "c1"],
      tapped: true,
    });

    expect(after.actionLog).toHaveLength(before.actionLog.length + 1);
    expect(after.actionLog.at(-1)?.message).toEqual({
      key: "tappedPermanents",
      params: { cards: ["Card 3", "Card 1"] },
    });
    expect(after.history).toBe(before.history);
  });

  it("logs an untap as an untap", () => {
    const after = play(boardOfThree(), {
      type: "setTapped",
      cardIds: ["c2"],
      tapped: false,
    });

    expect(after.actionLog.at(-1)?.message).toEqual({
      key: "untappedPermanents",
      params: { cards: ["Card 2"] },
    });
  });

  it.each([
    { why: "no permanent is named", cardIds: [] },
    { why: "one is named twice", cardIds: ["c1", "c1"] },
    { why: "one is not on the battlefield", cardIds: ["c1", "c4"] },
    { why: "every one is already tapped", cardIds: ["c2"] },
  ])("changes nothing when $why", ({ cardIds }) => {
    const before = boardOfThree();

    expect(play(before, { type: "setTapped", cardIds, tapped: true })).toBe(
      before
    );
  });
});

// ─── Send away ────────────────────────────────────────────────────────────
describe("sending several permanents away at once", () => {
  it.each(["graveyard", "exile", "hand"] as const)(
    "moves the chosen permanents to the %s together, after the cards already there",
    (to) => {
      const before = boardOfThree();

      const after = play(before, {
        type: "movePermanents",
        cardIds: ["c3", "c2"],
        to,
      });

      expect(ids(after.battlefield)).toEqual(["c1"]);
      expect(ids(after[to])).toEqual([...ids(before[to]), "c3", "c2"]);
    }
  );

  it("is one undo step with one line naming the permanents and the zone", () => {
    const before = boardOfThree();

    const after = play(before, {
      type: "movePermanents",
      cardIds: ["c1", "c2"],
      to: "exile",
    });

    expect(after.actionLog).toHaveLength(before.actionLog.length + 1);
    expect(after.actionLog.at(-1)?.message).toEqual({
      key: "movedPermanents",
      params: { cards: ["Card 1", "Card 2"], to: "exile" },
    });
    expect(gameWithoutMoves(play(after, { type: "undo" }))).toEqual(
      gameWithoutMoves(before)
    );
  });

  // CR 400.7: a card that changes zones keeps nothing of what it was on the battlefield.
  it("brings a permanent back untapped and without counters", () => {
    const after = play(
      boardOfThree(),
      { type: "movePermanents", cardIds: ["c2"], to: "graveyard" },
      {
        type: "moveToZone",
        cardId: "c2",
        from: "graveyard",
        to: "battlefield",
      }
    );

    expect(after.battlefield.at(-1)).toMatchObject({
      id: "c2",
      tapped: false,
      counters: 0,
    });
  });

  // CR 111.7: a token outside the battlefield ceases to exist.
  it("removes copies and tokens instead of moving them, and still names them", () => {
    const withCopy = play(boardOfThree(), {
      type: "createCardCopy",
      cardId: "c1",
    });

    const after = play(withCopy, {
      type: "movePermanents",
      cardIds: ["playtest-copy-fixed", "c3"],
      to: "graveyard",
    });

    expect(ids(after.battlefield)).toEqual(["c1", "c2"]);
    expect(ids(after.graveyard)).toEqual(["c3"]);
    expect(after.actionLog.at(-1)?.message).toEqual({
      key: "movedPermanents",
      params: { cards: ["Card 1", "Card 3"], to: "graveyard" },
    });
  });

  it.each([
    { why: "no permanent is named", cardIds: [] },
    { why: "one is named twice", cardIds: ["c1", "c1"] },
    { why: "one is not on the battlefield", cardIds: ["c1", "c4"] },
  ])("changes nothing when $why", ({ cardIds }) => {
    const before = boardOfThree();

    expect(
      play(before, { type: "movePermanents", cardIds, to: "graveyard" })
    ).toBe(before);
  });

  it("waits, as a group tap does, while a mulligan waits for its bottom cards (CR 103.5)", () => {
    const choosing = applyMulligan(boardOfThree(), deps);
    const waiting: PlaytestEngine = {
      ...choosing,
      battlefield: boardOfThree().battlefield,
    };

    expect(
      play(waiting, { type: "movePermanents", cardIds: ["c1"], to: "exile" })
    ).toBe(waiting);
    expect(
      play(waiting, { type: "setTapped", cardIds: ["c1"], tapped: true })
    ).toBe(waiting);
  });
});
