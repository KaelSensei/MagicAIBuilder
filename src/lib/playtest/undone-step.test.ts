/**
 * What an undo took back and a redo restored (I-07, "Undo the last zone change"): after each of
 * them the store holds the move's own log line, so the playtest can say it. Driven through the
 * store, as the buttons and the keys are.
 */
import { describe, expect, it } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { seededRandom } from "@/test/seeded-random";
import { createPlaytestStore } from "./store";

/** Twenty copies of one card, so a move names the same card whatever the shuffle. */
const deckOfForests = (): Deck =>
  aDeck({
    format: "commander",
    cards: Array.from({ length: 20 }, (_, index) =>
      aDeckCard({ id: `f${index}`, scryfallId: `f${index}`, name: "Forest" })
    ),
  });

/** A game just dealt, whose clock advances by one at each step. */
function aGame() {
  let now = 0;
  const store = createPlaytestStore({
    random: seededRandom(7),
    clock: { now: () => ++now },
  });
  store.getState().startPlaytest(deckOfForests());
  return store;
}

type Game = ReturnType<typeof aGame>;

/** Plays the first card of the hand. */
function playForest(store: Game): void {
  const { engine, moveToZone } = store.getState();
  const cardId = engine?.hand[0]?.id;
  if (cardId === undefined) throw new Error("the test expected a hand");
  moveToZone(cardId, "hand", "battlefield");
}

/** The id of the newest log line. */
function lastLineId(store: Game): number {
  const id = store.getState().engine?.actionLog.at(-1)?.id;
  if (id === undefined) throw new Error("the test expected a log line");
  return id;
}

const FOREST_PLAYED = {
  key: "moved",
  params: { card: "Forest", from: "hand", to: "battlefield" },
};

describe("the step an undo took back", () => {
  it("is the last move, as its log line says it", () => {
    const store = aGame();
    store.getState().drawCard();
    playForest(store);

    store.getState().undo();

    expect(store.getState().historyNotice?.message).toEqual(FOREST_PLAYED);
  });

  it("is the move itself when the move drew the turn-1 card on the way (CR 103.8c)", () => {
    const store = aGame();
    store.getState().nextPhase();
    expect(store.getState().engine?.actionLog).toHaveLength(2);

    store.getState().undo();

    expect(store.getState().historyNotice?.message).toEqual({
      key: "advancedToPhase",
      params: { phase: "Main1" },
    });
  });

  it("is the move the player rewrote the line of, in the move's own words", () => {
    const store = aGame();
    playForest(store);
    store.getState().editLogEntry(lastLineId(store), "Forest, tapped for mana");

    store.getState().undo();

    expect(store.getState().historyNotice?.message).toEqual(FOREST_PLAYED);
  });

  it("is the move the player removed the line of", () => {
    const store = aGame();
    playForest(store);
    store.getState().removeLogEntry(lastLineId(store));

    store.getState().undo();

    expect(store.getState().historyNotice?.message).toEqual(FOREST_PLAYED);
  });

  it("is the last move of cards, not the life the player noted since", () => {
    const store = aGame();
    playForest(store);
    store.getState().damage(3);

    store.getState().undo();

    expect(store.getState().historyNotice?.message).toEqual(FOREST_PLAYED);
    expect(store.getState().engine?.lifeTotal).toBe(37);
  });

  it("is said as restored after a redo", () => {
    const store = aGame();
    playForest(store);
    store.getState().undo();
    expect(store.getState().historyNotice?.kind).toBe("undone");

    store.getState().redo();

    expect(store.getState().historyNotice).toMatchObject({
      kind: "redone",
      message: FOREST_PLAYED,
    });
    expect(store.getState().engine?.battlefield).toHaveLength(1);
  });

  it("is told apart from the same move undone just before", () => {
    const store = aGame();
    store.getState().drawCard();
    store.getState().drawCard();

    store.getState().undo();
    const first = store.getState().historyNotice;
    store.getState().undo();
    const second = store.getState().historyNotice;

    expect(second?.message).toEqual(first?.message);
    expect(second?.timestamp).not.toBe(first?.timestamp);
  });

  it("is nothing before the first undo, nor when there is no step to take back", () => {
    const store = aGame();
    expect(store.getState().historyNotice).toBeNull();

    store.getState().undo();

    expect(store.getState().historyNotice).toBeNull();
  });

  it("is forgotten at the next move, and kept by a press that changes nothing", () => {
    const store = aGame();
    // An earlier step stays in the history: the next move must not name it either.
    store.getState().drawCard();
    playForest(store);
    store.getState().undo();

    store.getState().tap("not in play");
    expect(store.getState().historyNotice?.message).toEqual(FOREST_PLAYED);

    store.getState().drawCard();
    expect(store.getState().historyNotice).toBeNull();
  });

  it.each([
    [
      "the game is dealt again",
      (store: Game) => store.getState().resetPlaytest(),
    ],
    [
      "a new game starts",
      (store: Game) => store.getState().startPlaytest(deckOfForests()),
    ],
    ["the game stops", (store: Game) => store.getState().stopPlaytest()],
  ])("is forgotten when %s", (_, act) => {
    const store = aGame();
    playForest(store);
    store.getState().undo();
    expect(store.getState().historyNotice).not.toBeNull();

    act(store);

    expect(store.getState().historyNotice).toBeNull();
  });
});
