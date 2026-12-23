/**
 * Playtest games for the saved-game tests: a game some turns in, with something in every part of
 * the state that a save must bring back.
 *
 * @module playtest/testing/saved-game-samples
 */
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { seededRandom } from "@/test/seeded-random";
import { buildSetup, dealFrom, type PlaytestSetup } from "@/lib/playtest/deal";
import {
  reducePlaytest,
  type PlaytestCommand,
  type PlaytestCommandDeps,
  type PlaytestEngine,
} from "@/lib/playtest/engine";
import { gameToSave, type SavedGame } from "@/lib/playtest/saved-game";

/** When the sample game was saved. */
export const SAVED_AT = Date.UTC(2026, 11, 23, 14, 5);

/** A Commander deck of twenty cards, one of them two-faced. */
export function aPlayedDeck(overrides: Partial<Deck> = {}): Deck {
  return aDeck({
    id: "deck-1",
    name: "Kenrith",
    commander: aDeckCard({ id: "cmd", name: "Kenrith" }),
    cards: Array.from({ length: 20 }, (_, index) =>
      aDeckCard({ id: `c${index}`, name: `Card ${index}` })
    ),
    ...overrides,
  });
}

/** The moves of the sample game; each leaves a mark a save must keep. */
const MOVES: readonly PlaytestCommand[] = [
  { type: "nextTurn" },
  { type: "damage", amount: 3, description: "Goblin" },
  { type: "moveToZone", cardId: "cmd", from: "command", to: "battlefield" },
  { type: "tap", cardId: "cmd" },
  { type: "addCounter", cardId: "cmd", amount: 2 },
  {
    type: "createToken",
    token: { name: "Soldier", power: "1/1", colors: ["white"], kind: "token" },
  },
  { type: "rollDie", sides: 20 },
  { type: "recordMana", amount: 4 },
  { type: "addLogEntry", description: "Two lands short" },
];

/** A game and the setup it was dealt from, `MOVES` played. */
export function aRunningGame(deck: Deck = aPlayedDeck()): {
  readonly setup: PlaytestSetup;
  readonly engine: PlaytestEngine;
} {
  const deps: PlaytestCommandDeps = {
    random: seededRandom(7),
    clock: { now: () => SAVED_AT },
    newId: () => "token-1",
  };
  const setup = buildSetup(deck, {});
  const engine = MOVES.reduce(
    (state, move) => reducePlaytest(state, move, deps),
    dealFrom(setup, deps)
  );
  return { setup, engine };
}

/** The sample game as it is kept. */
export function aSavedGame(overrides: Partial<SavedGame> = {}): SavedGame {
  return {
    ...gameToSave(
      aRunningGame(),
      { format: "commander", version: null },
      SAVED_AT
    ),
    ...overrides,
  };
}
