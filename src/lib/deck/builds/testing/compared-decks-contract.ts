/**
 * The shared contract of the `ComparedDecks` port (ADR 0005): what the search for near duplicates
 * reads of a player's decks, on the fake and on PostgreSQL.
 *
 * Callers: `compared-decks.test.ts` and `prisma-compared-decks.prisma.test.ts`.
 *
 * @module deck/builds/testing/compared-decks-contract
 */
import { beforeEach, expect, it } from "vitest";
import type { ComparedDecks } from "@/lib/deck/builds/find-near-duplicates";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";

/** A deck to store. */
export interface SeededDeck {
  readonly name: string;
  readonly format: string;
  readonly cards: readonly NewDeckCard[];
}

/** Two players' decks in a store of their own. */
export interface ComparedDecksHarness {
  readonly decks: ComparedDecks;
  readonly userId: string;
  /** The ids of the player's decks, in the order given to the seed. */
  readonly deckIds: readonly string[];
  readonly otherPlayer: {
    readonly userId: string;
    readonly deckIds: readonly string[];
  };
}

const PAIR: SeededDeck = {
  name: "Partners",
  format: "commander",
  cards: [
    newDeckCard("Thrasios, Triton Hero", { isCommander: true }),
    newDeckCard("Tymna the Weaver", { isPartner: true }),
    newDeckCard("Lurrus of the Dream-Den", { category: "companion" }),
    newDeckCard("Forest", { quantity: 6 }),
    newDeckCard("Opt", { zone: "sideboard" }),
  ],
};
const MODERN: SeededDeck = {
  name: "Burn",
  format: "modern",
  cards: [newDeckCard("Mountain", { quantity: 20 })],
};

/**
 * Registers the contract cases.
 *
 * @param seed - stores the player's decks, the last edited first, and those of another player
 */
export function describeComparedDecksContract(
  seed: (
    decks: readonly SeededDeck[],
    others: readonly SeededDeck[]
  ) => Promise<ComparedDecksHarness>
): void {
  let harness: ComparedDecksHarness;
  beforeEach(async () => {
    harness = await seed([PAIR, MODERN], [PAIR]);
  });

  it("reads the player's decks, the last edited first, with who leads each", async () => {
    const { decks, userId, deckIds } = harness;
    const read = await decks.lastEdited(userId, 10);

    expect(
      read.map((deck) => ({
        ...deck,
        commanders: deck.commanders.toSorted(),
      }))
    ).toEqual([
      {
        id: deckIds[0],
        name: "Partners",
        format: "commander",
        commanders: ["Thrasios, Triton Hero", "Tymna the Weaver"],
      },
      { id: deckIds[1], name: "Burn", format: "modern", commanders: [] },
    ]);
  });

  it("reads no more decks than asked", async () => {
    const { decks, userId, deckIds } = harness;
    const read = await decks.lastEdited(userId, 1);

    expect(read.map(({ id }) => id)).toEqual([deckIds[0]]);
  });

  it("reads the main zone of the decks asked for, and of no other player's", async () => {
    const { decks, userId, deckIds, otherPlayer } = harness;
    const rows = await decks.mainDeckRows(userId, [
      deckIds[0],
      ...otherPlayer.deckIds,
    ]);

    expect(new Set(rows.map(({ deckId }) => deckId))).toEqual(
      new Set([deckIds[0]])
    );
    expect(rows.map(({ name }) => name).toSorted()).toEqual([
      "Forest",
      "Lurrus of the Dream-Den",
      "Thrasios, Triton Hero",
      "Tymna the Weaver",
    ]);
    expect(rows.find(({ name }) => name === "Forest")).toMatchObject({
      quantity: 6,
      zone: "main",
      isCommander: false,
      isPartner: false,
      category: "other",
    });
  });
}
