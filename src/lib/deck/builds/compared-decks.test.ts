// @vitest-environment node
/** The contract of the compared decks on the fake the other tests use. */
import { describe } from "vitest";
import {
  describeComparedDecksContract,
  type SeededDeck,
} from "./testing/compared-decks-contract";
import { inMemoryComparedDecks } from "./testing/in-memory-compared-decks";

const heldBy = (userId: string, decks: readonly SeededDeck[]) =>
  decks.map(({ name, format, cards }, index) => ({
    userId,
    id: `${userId}-deck-${index}`,
    name,
    format,
    rows: cards,
  }));

describe("compared decks in memory", () => {
  describeComparedDecksContract(async (decks, others) => {
    const [mine, theirs] = [heldBy("me", decks), heldBy("them", others)];
    return {
      decks: inMemoryComparedDecks([...theirs, ...mine]).decks,
      userId: "me",
      deckIds: mine.map(({ id }) => id),
      otherPlayer: { userId: "them", deckIds: theirs.map(({ id }) => id) },
    };
  });
});
