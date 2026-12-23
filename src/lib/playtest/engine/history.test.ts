/**
 * Undoing the last move of cards and restoring it (I-07, "Undo the last zone change"): what an
 * undo puts back, what it leaves as the player set it since, and what a redo restores. Driven
 * through the reducer, as every button and key is.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import {
  createPlaytestState,
  defaultPlaytestCommandDeps,
  reducePlaytest,
  type PlaytestCommand,
  type PlaytestEngine,
} from "@/lib/playtest/engine";

/** Always picks the last index, so the deal keeps the deck's order. */
const keepOrder = { intBelow: (upperExclusive: number) => upperExclusive - 1 };
/** Always picks the first index, so a shuffle changes the order. */
const changeOrder = { intBelow: () => 0 };

const COMMANDER = aDeckCard({ id: "kenrith", name: "Kenrith" });

/** A one-on-one game just dealt: `c1` to `c7` in hand, `c8` on top of the library. */
function aGame(overrides: Partial<PlaytestEngine> = {}): PlaytestEngine {
  return createPlaytestState(
    Array.from({ length: 12 }, (_, index) =>
      aDeckCard({ id: `c${index + 1}`, name: `Card ${index + 1}` })
    ),
    {
      multiplayer: false,
      firstMulliganFree: false,
      commandZone: [COMMANDER],
      commanderDamageOpponents: 1,
      ...overrides,
    },
    { random: keepOrder }
  );
}

function play(
  state: PlaytestEngine,
  ...commands: readonly PlaytestCommand[]
): PlaytestEngine {
  return commands.reduce(
    (game, command) =>
      reducePlaytest(game, command, {
        ...defaultPlaytestCommandDeps,
        random: changeOrder,
      }),
    state
  );
}

const UNDO: PlaytestCommand = { type: "undo" };
const REDO: PlaytestCommand = { type: "redo" };
const DRAW: PlaytestCommand = { type: "draw" };
const PLAY_C1: PlaytestCommand = {
  type: "moveToZone",
  cardId: "c1",
  from: "hand",
  to: "battlefield",
};

/** The cards of every zone, in order. */
function zones(state: PlaytestEngine) {
  const ids = (cards: readonly { readonly id: string }[]) =>
    cards.map((card) => card.id);
  return {
    hand: ids(state.hand),
    library: ids(state.library),
    battlefield: ids(state.battlefield),
    graveyard: ids(state.graveyard),
    exile: ids(state.exile),
    commandZone: ids(state.commandZone),
  };
}

describe("undo takes back the last move of cards", () => {
  it("keeps the life total noted since", () => {
    const dealt = aGame();

    const undone = play(dealt, DRAW, { type: "damage", amount: 3 }, UNDO);

    expect(zones(undone)).toEqual(zones(dealt));
    expect(undone.lifeTotal).toBe(dealt.lifeTotal - 3);
    expect(undone.lifeHistory).toHaveLength(1);
  });

  it("takes the move's line out of the log, and keeps the notes written since", () => {
    const undone = play(
      aGame(),
      DRAW,
      { type: "addLogEntry", description: "Two mana left" },
      UNDO
    );

    expect(undone.actionLog.map((line) => line.message)).toEqual([
      { key: "note", params: { text: "Two mana left" } },
    ]);
  });

  it("keeps the move's line when the player has rewritten it: it is their note now", () => {
    const drawn = play(aGame(), DRAW);
    const lineId = drawn.actionLog.at(-1)?.id ?? 0;

    const undone = play(
      drawn,
      { type: "editLogEntry", entryId: lineId, description: "Drew a dud" },
      UNDO
    );

    expect(undone.hand).toHaveLength(7);
    expect(undone.actionLog.map((line) => line.message)).toEqual([
      { key: "note", params: { text: "Drew a dud" } },
    ]);
  });

  it("keeps the counters and taps set since on the permanents it does not move", () => {
    const undone = play(
      aGame(),
      PLAY_C1,
      DRAW,
      { type: "addCounter", cardId: "c1", amount: 2 },
      { type: "tap", cardId: "c1" },
      UNDO
    );

    expect(undone.hand).toHaveLength(6);
    expect(undone.battlefield).toMatchObject([
      { id: "c1", counters: 2, tapped: true },
    ]);
  });

  it("brings a permanent back as it left, tapped and with its counters", () => {
    const undone = play(
      aGame(),
      PLAY_C1,
      { type: "addCounter", cardId: "c1", amount: 3 },
      { type: "tap", cardId: "c1" },
      { type: "movePermanents", cardIds: ["c1"], to: "graveyard" },
      UNDO
    );

    expect(undone.graveyard).toEqual([]);
    expect(undone.battlefield).toMatchObject([
      { id: "c1", counters: 3, tapped: true },
    ]);
  });

  it("takes back the start of a turn: the draw, the turn and the untapping, and keeps a tap made since", () => {
    const secondTurn = play(
      aGame(),
      PLAY_C1,
      { ...PLAY_C1, cardId: "c2" },
      { type: "nextPhase" },
      { type: "tap", cardId: "c1" }
    );

    const undone = play(
      secondTurn,
      { type: "nextTurn" },
      { type: "tap", cardId: "c2" },
      UNDO
    );

    expect(zones(undone)).toEqual(zones(secondTurn));
    expect(undone).toMatchObject({ turn: 1, phase: "Main1" });
    expect(undone.battlefield).toMatchObject([
      { id: "c1", tapped: true },
      { id: "c2", tapped: true },
    ]);
  });

  it("leaves the step of the turn the player has gone on to", () => {
    const undone = play(
      aGame(),
      { type: "nextPhase" },
      PLAY_C1,
      { type: "nextPhase" },
      UNDO
    );

    expect(undone.battlefield).toEqual([]);
    expect(undone).toMatchObject({ turn: 1, phase: "Combat" });
  });
});

describe("redo restores what the last undo took back", () => {
  it("moves the cards again, and writes the move's line back in its place", () => {
    const played = play(aGame(), DRAW, PLAY_C1);

    const redone = play(played, UNDO, UNDO, REDO, REDO);

    expect(zones(redone)).toEqual(zones(played));
    expect(redone.actionLog).toEqual(played.actionLog);
  });

  it("is forgotten at the next move of cards", () => {
    const undone = play(aGame(), DRAW, UNDO);

    const played = play(undone, PLAY_C1);

    expect(play(played, REDO)).toBe(played);
  });

  it("changes nothing when nothing was undone", () => {
    const drawn = play(aGame(), DRAW);

    expect(play(drawn, REDO)).toBe(drawn);
  });

  it("brings a permanent back with the counters it had when its play was undone", () => {
    const played = play(
      aGame(),
      PLAY_C1,
      { type: "addCounter", cardId: "c1", amount: 2 },
      { type: "tap", cardId: "c1" }
    );

    const undone = play(played, UNDO);
    expect(undone.battlefield).toEqual([]);

    expect(play(undone, REDO).battlefield).toEqual(played.battlefield);
  });

  it("keeps what the player noted between the undo and the redo", () => {
    const redone = play(
      aGame(),
      PLAY_C1,
      DRAW,
      UNDO,
      { type: "heal", amount: 4 },
      { type: "addCounter", cardId: "c1", amount: 1 },
      REDO
    );

    expect(redone.hand).toHaveLength(7);
    expect(redone.lifeTotal).toBe(44);
    expect(redone.battlefield).toMatchObject([{ id: "c1", counters: 1 }]);
    // The draw is back in its place, before what came after it.
    expect(redone.actionLog.map((line) => line.message.key)).toEqual([
      "moved",
      "drewCard",
      "gainedLife",
      "counterAdded",
    ]);
  });

  it("goes back to the step of the turn the undo left, when the move had changed the turn", () => {
    const thirdStep = play(
      aGame(),
      { type: "nextTurn" },
      { type: "nextPhase" }
    );
    expect(thirdStep).toMatchObject({ turn: 2, phase: "Main1" });

    const undone = play(thirdStep, UNDO);
    expect(undone).toMatchObject({ turn: 1, phase: "Draw" });

    expect(play(undone, REDO)).toMatchObject({ turn: 2, phase: "Main1" });
  });

  it("can be undone again", () => {
    const dealt = aGame();

    const again = play(dealt, DRAW, UNDO, REDO, UNDO);

    expect(zones(again)).toEqual(zones(dealt));
    expect(again.actionLog).toEqual([]);
  });
});

describe("undo and redo around a mulligan (CR 103.5)", () => {
  it("goes back to the choice of the bottom cards, then to the hand before the mulligan, and forward again", () => {
    const dealt = aGame();
    const choosing = play(dealt, { type: "mulligan" });
    const bottomed = choosing.hand[0]?.id ?? "";
    const kept = play(choosing, { type: "bottomCards", cardIds: [bottomed] });

    const back = play(kept, UNDO);
    expect(back.cardsToBottom).toBe(1);
    expect(zones(back)).toEqual(zones(choosing));
    // Nothing else is played until the choice is made.
    expect(play(back, DRAW)).toBe(back);

    const further = play(back, UNDO);
    expect(further).toMatchObject({ cardsToBottom: 0, mulliganCount: 0 });
    expect(zones(further)).toEqual(zones(dealt));

    expect(play(further, REDO).cardsToBottom).toBe(1);
    expect(zones(play(further, REDO, REDO))).toEqual(zones(kept));
  });

  it("owes the turn-1 draw again once the step that took it is undone (CR 103.8c)", () => {
    const undone = play(
      aGame({ multiplayer: true }),
      { type: "nextPhase" },
      { type: "nextPhase" },
      UNDO
    );
    expect(undone).toMatchObject({ turn: 1, phase: "Draw" });
    expect(undone.hand).toHaveLength(7);

    expect(play(undone, { type: "nextPhase" }).hand).toHaveLength(8);
  });
});
