/**
 * No card is ever lost or duplicated, whatever the player does and undoes (I-07): seeded games of
 * random moves, notes, undos and redos, checked after every step.
 *
 * A failing game names its seed and its step, and the seed replays it.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { seededRandom } from "@/test/seeded-random";
import {
  createPlaytestState,
  reducePlaytest,
  type CardZone,
  type PlaytestCommand,
  type PlaytestCommandDeps,
  type PlaytestEngine,
  type RandomSource,
} from "@/lib/playtest/engine";
import { gameWithoutMoves } from "@/lib/playtest/testing/game-without-moves";

const GAMES = 150;
const STEPS = 80;

const ZONES: readonly CardZone[] = [
  "hand",
  "library",
  "battlefield",
  "graveyard",
  "exile",
  "command",
];

const cardsIn = (state: PlaytestEngine, zone: CardZone) =>
  zone === "command" ? state.commandZone : state[zone];

/** The ids each zone holds, in order: what a move changes and an undo puts back. */
const zoneIds = (state: PlaytestEngine): readonly (readonly string[])[] =>
  ZONES.map((zone) => cardsIn(state, zone).map((card) => card.id));

/** The deck's cards, wherever they are; a token or a copy is not one of them. */
const deckCardIds = (state: PlaytestEngine): readonly string[] =>
  zoneIds(state)
    .flat()
    .filter((id) => !id.startsWith("playtest-"))
    .sort((a, b) => a.localeCompare(b));

/** What the player sets by hand, which no undo or redo may change. */
const notes = (state: PlaytestEngine) => ({
  lifeTotal: state.lifeTotal,
  lifeHistory: state.lifeHistory,
  commanderDamage: state.commanderDamage,
  designations: state.designations,
  diceRolls: state.diceRolls,
  written: state.actionLog.filter((line) => line.message.key === "note"),
});

/** A shuffled Commander game: twenty cards in the library and the hand, and two commanders. */
function aGame(deps: PlaytestCommandDeps): PlaytestEngine {
  return createPlaytestState(
    Array.from({ length: 20 }, (_, index) => aDeckCard({ id: `c${index}` })),
    {
      commandZone: [aDeckCard({ id: "tymna" }), aDeckCard({ id: "kraum" })],
      commanderDamageOpponents: 3,
    },
    deps
  );
}

/** One of `items`, or undefined when there is none. */
function pick<T>(random: RandomSource, items: readonly T[]): T | undefined {
  return items.length === 0 ? undefined : items[random.intBelow(items.length)];
}

/** Some cards of a zone: up to three different ones, in a random order. */
function pickIds(
  random: RandomSource,
  cards: readonly { readonly id: string }[]
): readonly string[] {
  const drawn = Array.from({ length: 3 }, () => pick(random, cards)?.id);
  return [...new Set(drawn.filter((id) => id !== undefined))];
}

/** Moves of cards, each as a player could make it from `state`. */
const MOVES: readonly ((
  state: PlaytestEngine,
  random: RandomSource
) => PlaytestCommand)[] = [
  () => ({ type: "draw" }),
  () => ({ type: "shuffleLibrary" }),
  () => ({ type: "nextTurn" }),
  () => ({ type: "nextPhase" }),
  () => ({ type: "mulligan" }),
  (state, random) => {
    const from = pick(random, ZONES) ?? "hand";
    return {
      type: "moveToZone",
      cardId: pick(random, cardsIn(state, from))?.id ?? "none",
      from,
      to: pick(random, ZONES) ?? "battlefield",
    };
  },
  (state, random) => ({
    type: "movePermanents",
    cardIds: pickIds(random, state.battlefield),
    to: pick(random, ["graveyard", "exile", "hand"] as const) ?? "hand",
  }),
  (state, random) => ({
    type: "putFromLibrary",
    cardIds: pickIds(random, state.library),
    to: pick(random, ["battlefield", "hand"] as const) ?? "hand",
    shuffle: random.intBelow(2) === 1,
  }),
  (state, random) => ({
    type: "createCardCopy",
    cardId: pick(random, state.battlefield)?.id ?? "none",
  }),
  () => ({
    type: "createToken",
    token: { name: "Soldier", power: "1/1", colors: ["white"], kind: "token" },
  }),
];

/** What the player notes by hand. */
const NOTES: readonly ((
  state: PlaytestEngine,
  random: RandomSource
) => PlaytestCommand)[] = [
  () => ({ type: "damage", amount: 2 }),
  () => ({ type: "heal", amount: 1 }),
  () => ({ type: "untapAll" }),
  () => ({ type: "rollDie", sides: 6 }),
  () => ({ type: "recordMana", amount: 3 }),
  () => ({ type: "ringTempts" }),
  () => ({ type: "gainCitysBlessing" }),
  () => ({ type: "removeCitysBlessing" }),
  () => ({ type: "removeRingTemptation" }),
  () => ({ type: "clearDayNight" }),
  () => ({ type: "previousPhase" }),
  () => ({
    type: "correctCommanderDamage",
    opponent: 2,
    commanderId: "kraum",
    amount: 2,
  }),
  () => ({ type: "setDayNight", dayNight: "night" }),
  () => ({ type: "toggleDesignation", designation: "monarch" }),
  () => ({ type: "playerCounter", counter: "poison", amount: 1 }),
  () => ({ type: "addLogEntry", description: "a note" }),
  () => ({
    type: "commanderDamage",
    opponent: 2,
    commanderId: "kraum",
    amount: 4,
  }),
  (state, random) => ({
    type: "tap",
    cardId: pick(random, state.battlefield)?.id ?? "none",
  }),
  (state, random) => ({
    type: "setTapped",
    cardIds: pickIds(random, state.battlefield),
    tapped: true,
  }),
  (state, random) => ({
    type: "addCounter",
    cardId: pick(random, state.battlefield)?.id ?? "none",
    amount: 1,
  }),
  (state, random) => ({
    type: "editLogEntry",
    entryId: pick(random, state.actionLog)?.id ?? 0,
    description: "rewritten",
  }),
  (state, random) => ({
    type: "removeLogEntry",
    entryId: pick(random, state.actionLog)?.id ?? 0,
  }),
];

/** The next thing the player does: a move, a note, an undo or a redo, about as often each. */
function nextCommand(
  state: PlaytestEngine,
  random: RandomSource
): PlaytestCommand {
  // CR 103.5: a pending choice settles before anything else, unless the mulligan is taken back.
  if (state.cardsToBottom > 0 && random.intBelow(3) > 0) {
    const cardIds = state.hand
      .slice(0, state.cardsToBottom)
      .map(({ id }) => id);
    return { type: "bottomCards", cardIds };
  }
  switch (random.intBelow(5)) {
    case 0:
      return { type: "undo" };
    case 1:
      return { type: "redo" };
    case 2:
      return pick(random, NOTES)?.(state, random) ?? { type: "undo" };
    default:
      return pick(random, MOVES)?.(state, random) ?? { type: "undo" };
  }
}

/** The zones each undo and each redo must bring back, kept beside the engine as it plays. */
interface Expected {
  readonly past: readonly (readonly (readonly string[])[])[];
  readonly future: readonly (readonly (readonly string[])[])[];
}

/** Checks one step against what the zones held before it, and returns what to expect next. */
function checkStep(
  before: PlaytestEngine,
  after: PlaytestEngine,
  { type }: PlaytestCommand,
  { past, future }: Expected
): Expected {
  if (after === before) return { past, future };
  const left = zoneIds(before);
  switch (type) {
    case "undo":
      expect(zoneIds(after)).toEqual(past.at(0));
      expect(notes(after)).toEqual(notes(before));
      return { past: past.slice(1), future: [left, ...future] };
    case "redo":
      expect(zoneIds(after)).toEqual(future.at(0));
      expect(notes(after)).toEqual(notes(before));
      return { past: [left, ...past], future: future.slice(1) };
    default:
      if (after.history.length > before.history.length)
        return { past: [left, ...past], future: [] };
      // A note leaves every card in its place, and the redo possible.
      expect(zoneIds(after)).toEqual(left);
      return { past, future };
  }
}

describe("random games of moves, notes, undos and redos", () => {
  it("keep every card of the deck, once, in one zone, and put the zones back as they were", () => {
    let undone = 0;
    let redone = 0;
    for (let seed = 1; seed <= GAMES; seed++) {
      const random = seededRandom(seed);
      let created = 0;
      const deps: PlaytestCommandDeps = {
        random,
        clock: { now: () => 0 },
        newId: () => `${++created}`,
      };
      let state = aGame(deps);
      const deck = deckCardIds(state);
      let expected: Expected = { past: [], future: [] };

      for (let step = 1; step <= STEPS; step++) {
        const command = nextCommand(state, random);
        const next = reducePlaytest(state, command, deps);
        const where = `seed ${seed}, step ${step}, ${command.type}`;

        expect(deckCardIds(next), where).toEqual(deck);
        const everyId = zoneIds(next).flat();
        expect(new Set(everyId).size, where).toBe(everyId.length);
        const lineIds = next.actionLog.map((line) => line.id);
        expect(lineIds, where).toEqual(
          [...new Set(lineIds)].sort((a, b) => a - b)
        );
        expected = checkStep(state, next, command, expected);

        if (next !== state && command.type === "undo") {
          undone++;
          // Straight back: the redo leaves the table and the log exactly as they were.
          const back = reducePlaytest(next, { type: "redo" }, deps);
          expect(gameWithoutMoves(back), where).toEqual(
            gameWithoutMoves(state)
          );
        }
        if (next !== state && command.type === "redo") redone++;
        state = next;
      }
    }
    // The games did undo and redo: the checks above were not idle.
    expect(undone).toBeGreaterThan(GAMES);
    expect(redone).toBeGreaterThan(GAMES);
  });
});
