/**
 * Going back one step after a mistaken "Next phase" (I-07): the marker moves, and nothing else.
 * What the step had done stays done, so going forward again never does it twice.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import {
  createPlaytestState,
  PHASES,
  reducePlaytest,
  type PlaytestCommand,
  type PlaytestEngine,
} from "@/lib/playtest/engine";

const NEXT: PlaytestCommand = { type: "nextPhase" };
const BACK: PlaytestCommand = { type: "previousPhase" };
const UNDO: PlaytestCommand = { type: "undo" };
const REDO: PlaytestCommand = { type: "redo" };

/** A game just dealt, seven cards in hand, waiting in the Draw step of turn 1. */
function aGame(overrides: Partial<PlaytestEngine> = {}): PlaytestEngine {
  return createPlaytestState(
    Array.from({ length: 12 }, (_, index) =>
      aDeckCard({ id: `c${index + 1}`, name: `Card ${index + 1}` })
    ),
    { multiplayer: false, ...overrides }
  );
}

const play = (
  state: PlaytestEngine,
  ...commands: readonly PlaytestCommand[]
): PlaytestEngine =>
  commands.reduce((game, command) => reducePlaytest(game, command), state);

const linesOfTurnOneDraw = (state: PlaytestEngine) =>
  state.actionLog.filter((line) => line.message.key === "drewFirstTurnCard");

describe("going back one step of the turn", () => {
  it.each(PHASES.slice(1).map((phase, index) => [phase, PHASES[index]]))(
    "goes from %s to %s",
    (phase, previous) => {
      expect(play({ ...aGame(), phase }, BACK).phase).toBe(previous);
    }
  );

  it("stays in the turn: its first step has none before it", () => {
    const start = { ...aGame(), turn: 2, phase: "Untap" as const };

    expect(play(start, BACK)).toBe(start);
  });

  it("moves the marker only: no card drawn, nothing untapped", () => {
    const [permanent] = aGame().hand;
    if (permanent === undefined) throw new Error("the test expected a hand");
    const game = {
      ...aGame(),
      turn: 2,
      phase: "Main1" as const,
      battlefield: [{ ...permanent, id: "bear", tapped: true, counters: 2 }],
    };

    const back = play(game, BACK, BACK, BACK, BACK);

    expect(back.phase).toBe("Untap");
    expect(back.turn).toBe(2);
    expect(back.hand).toBe(game.hand);
    expect(back.library).toBe(game.library);
    expect(back.battlefield).toBe(game.battlefield);
  });

  it("writes itself as a correction, in the step it leaves", () => {
    const back = play({ ...aGame(), phase: "Combat" }, BACK);

    expect(back.actionLog.at(-1)).toMatchObject({
      phase: "Combat",
      message: { key: "steppedBackToPhase", params: { phase: "Main1" } },
    });
  });
});

describe("going back over the turn-1 draw of a multiplayer game (CR 103.8c)", () => {
  it.each([
    ["one step", [BACK, NEXT]],
    ["to the start of the turn", [BACK, BACK, BACK, NEXT, NEXT, NEXT]],
  ])(
    "takes the draw once, going back %s and forward again",
    (_how, commands) => {
      const drawn = play(aGame({ multiplayer: true }), NEXT);
      expect(drawn.hand).toHaveLength(8);

      const again = play(drawn, ...commands);

      expect(again.phase).toBe("Main1");
      expect(again.hand).toEqual(drawn.hand);
      expect(linesOfTurnOneDraw(again)).toHaveLength(1);
    }
  );

  it("draws one card for turn 2 after going back to the Draw step of turn 1", () => {
    const drawn = play(aGame({ multiplayer: true }), NEXT, BACK);

    const turnTwo = play(drawn, { type: "nextTurn" });

    expect(turnTwo.hand).toHaveLength(9);
    expect(linesOfTurnOneDraw(turnTwo)).toHaveLength(1);
  });

  it("still owes the draw when going back from the Draw step before it is taken", () => {
    const main = play(aGame({ multiplayer: true }), BACK, NEXT, NEXT);

    expect(main.phase).toBe("Main1");
    expect(main.hand).toHaveLength(8);
  });

  it("owes the draw again once an undo has taken it back, and not once a redo has restored it", () => {
    const undone = play(aGame({ multiplayer: true }), NEXT, BACK, UNDO);
    expect(undone.hand).toHaveLength(7);
    expect(play(undone, NEXT).hand).toHaveLength(8);

    const redone = play(undone, REDO);
    expect(redone.phase).toBe("Draw");
    expect(redone.hand).toHaveLength(8);
    expect(play(redone, NEXT).hand).toHaveLength(8);
  });
});
