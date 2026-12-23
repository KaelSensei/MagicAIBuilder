/**
 * What every correction of a mistaken note has in common (I-07): it writes one line in the log, it
 * is no undo step, and it changes no figure read from the log. Each is played through the reducer.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { summarizeActionLog } from "./action-log-export";
import { analyzeEngineDrawProgress } from "./draw-progress-evidence";
import {
  createPlaytestState,
  reducePlaytest,
  type PlaytestCommand,
  type PlaytestEngine,
} from "./engine";

const play = (
  state: PlaytestEngine,
  ...commands: readonly PlaytestCommand[]
): PlaytestEngine =>
  commands.reduce((game, command) => reducePlaytest(game, command), state);

const TALLY = { opponent: 1, commanderId: "kenrith", amount: 7 } as const;

/** Main phase of turn 2 of a multiplayer game, with every kind of evidence and every mistake. */
function aGameWithMistakes(): PlaytestEngine {
  const dealt = createPlaytestState(
    Array.from({ length: 20 }, (_, index) =>
      aDeckCard({ id: `c${index + 1}`, name: `Card ${index + 1}` })
    ),
    {
      commandZone: [aDeckCard({ id: "kenrith", name: "Kenrith" })],
      commanderDamageOpponents: 3,
    }
  );
  return play(
    dealt,
    { type: "nextTurn" },
    { type: "nextPhase" },
    { type: "damage", amount: 3 },
    { type: "heal", amount: 1 },
    { type: "recordMana", amount: 4 },
    { type: "commanderDamage", ...TALLY },
    { type: "ringTempts" },
    { type: "gainCitysBlessing" },
    { type: "setDayNight", dayNight: "day" },
    { type: "draw" },
    { type: "draw" },
    { type: "undo" }
  );
}

const CORRECTIONS: readonly PlaytestCommand[] = [
  { type: "correctCommanderDamage", ...TALLY },
  { type: "removeRingTemptation" },
  { type: "removeCitysBlessing" },
  { type: "clearDayNight" },
  { type: "previousPhase" },
];

/** The figures the evidence box, the exports and the draw panel show. */
const evidence = (state: PlaytestEngine) => ({
  turns: summarizeActionLog(state.actionLog).map(
    ({ entries: _entries, ...figures }) => figures
  ),
  draws: analyzeEngineDrawProgress(state),
  life: state.lifeTotal,
  lifeHistory: state.lifeHistory,
});

describe.each(CORRECTIONS)("the correction $type", (correction) => {
  it("writes one line in the log and is no undo step: undo and redo stay as they were", () => {
    const before = aGameWithMistakes();

    const after = play(before, correction);

    expect(after.actionLog).toHaveLength(before.actionLog.length + 1);
    expect(after.actionLog.slice(0, -1)).toEqual(before.actionLog);
    expect(after.history).toBe(before.history);
    expect(after.undoneMoves).toBe(before.undoneMoves);
    expect(after.undoneMoves).toHaveLength(1);
  });

  it("changes no figure read from the log", () => {
    const before = aGameWithMistakes();

    expect(evidence(play(before, correction))).toEqual(evidence(before));
  });
});

describe("untapping everything by mistake", () => {
  it("is corrected by tapping again, one by one or together, with no undo step", () => {
    const board = play(
      aGameWithMistakes(),
      {
        type: "moveToZone",
        cardId: "kenrith",
        from: "command",
        to: "battlefield",
      },
      {
        type: "createToken",
        token: {
          name: "Soldier",
          power: "1/1",
          colors: ["white"],
          kind: "token",
        },
      }
    );
    const cardIds = board.battlefield.map((card) => card.id);
    const attacked = play(board, { type: "setTapped", cardIds, tapped: true });
    const untapped = play(attacked, { type: "untapAll" });
    expect(untapped.battlefield.some((card) => card.tapped)).toBe(false);

    const oneByOne = play(
      untapped,
      ...cardIds.map((cardId) => ({ type: "tap", cardId }) as const)
    );
    const together = play(untapped, {
      type: "setTapped",
      cardIds,
      tapped: true,
    });

    expect(oneByOne.battlefield).toEqual(attacked.battlefield);
    expect(together.battlefield).toEqual(attacked.battlefield);
    expect(oneByOne.history).toBe(board.history);
  });
});
