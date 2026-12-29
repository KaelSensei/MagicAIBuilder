// @vitest-environment node
/**
 * Every write of the deck repository, a restore and a reviewed change set leave the search row a
 * full rebuild would give, or none (I-75 8.5), over one set of tables that keeps a `$transaction`
 * only when its callback resolves.
 *
 * The routes with a transaction of their own are held by `deck-writes.test.ts`, which reads the
 * code, and by `public-deck-search.prisma.test.ts`, on PostgreSQL.
 */
import type { PrismaClient } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { prismaChangeSetStore } from "@/lib/deck/change-set/prisma-change-set-store";
import { prismaDeckRepository } from "@/lib/deck/deck-repository";
import { prismaSnapshotStore } from "@/lib/deck/prisma-snapshot-store";
import { restoredDeck } from "@/lib/deck/snapshot-restore";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { CARDS_DECK, deckCardsDb } from "@/test/deck-cards-db-fake";
import { deckCard } from "@/test/playtest-db-fake";
import { stubPrisma } from "@/test/prisma-stub";
import { syncDeckSearchRows } from "./prisma-public-deck-search-store";
import { publicDeckSearchRow } from "./public-deck-search-row";

const TARGET = { deckId: CARDS_DECK.id };
const SOL_RING = deckCard("Sol Ring", { price: 2 });
const KRENKO = newDeckCard("Krenko, Mob Boss", {
  isCommander: true,
  colorIdentity: ["R"],
});
const NO_EDIT = {
  removeCardIds: [],
  clearSlots: [],
  addCards: [],
  fields: {},
  quantityChanges: [],
  printingChanges: [],
};
const REPRINT = {
  cardId: SOL_RING.id,
  scryfallId: "another-printing",
  imageUri: "",
  artCropUri: "",
  price: 9,
  priceEur: 7.5,
  printingSource: "manual",
};

const client: PrismaClient = stubPrisma({ prisma }, deckCardsDb.prisma).prisma;
const repository = prismaDeckRepository(client);
const changeSets = prismaChangeSetStore(client);

/** What a rebuild from nothing would store for the deck, but the day it was listed. */
function rebuilt() {
  const deck = deckCardsDb.deck();
  return publicDeckSearchRow({
    ...deck,
    owner: { id: deck.userId, moderationState: "visible" },
    cards: deckCardsDb.cards(),
  });
}

function applyChangeSet() {
  return changeSets.apply({
    deckId: CARDS_DECK.id,
    kind: "completion",
    reviewedVersion: deckCardsDb.deck().version,
    inputsHash: "hash-1",
    ruleVersion: 5,
    snapshotName: "Before completion",
    edit: {
      removeCardIds: [],
      quantityChanges: [],
      addCards: [newDeckCard("Opt")],
    },
  });
}

async function revertChangeSet() {
  const applied = await applyChangeSet();
  if (applied.kind !== "applied") throw new Error("Not applied");
  return changeSets.revert({
    deckId: CARDS_DECK.id,
    changeSetId: applied.changeSet.id,
    expectedVersion: deckCardsDb.deck().version,
    plan: {
      removeCardIds: [SOL_RING.id],
      quantityChanges: [],
      printingChanges: [],
      returningRows: [],
      moves: [],
      kept: [],
    },
  });
}

/** Each write, and what it must show in the row. */
const WRITES: readonly (readonly [
  name: string,
  write: () => Promise<unknown>,
  shows: object,
])[] = [
  [
    "a card added",
    () => repository.addCard(TARGET, newDeckCard("Opt")),
    { cardNames: ["opt", "sol ring"], cardCount: 2 },
  ],
  [
    "a card edited",
    () => repository.editCard(TARGET, SOL_RING.id, { quantity: 3 }),
    { cardCount: 3, priceUsdCents: 600 },
  ],
  [
    "a card removed",
    () => repository.removeCard(TARGET, SOL_RING.id),
    { cardNames: [] },
  ],
  [
    "every card removed",
    () => repository.removeAllCards(TARGET),
    { cardCount: 0 },
  ],
  [
    "a new commander",
    () =>
      repository.writeCommandZone(TARGET, {
        ...NO_EDIT,
        addCards: [KRENKO],
        fields: { commanderName: KRENKO.name },
      }),
    { commanderSlug: "krenko-mob-boss", colorIdentity: 0b01000 },
  ],
  [
    "a bulk edit",
    () => repository.applyBulkEdit(TARGET, { ...NO_EDIT, addCards: [KRENKO] }),
    { cardCount: 2, commanderSlug: "krenko-mob-boss" },
  ],
  [
    "another printing",
    () =>
      repository.applyBulkEdit(TARGET, {
        ...NO_EDIT,
        printingChanges: [REPRINT],
      }),
    { priceUsdCents: 900 },
  ],
  // The theme is private, but the write dates the deck, which is what search sorts by.
  ["a theme", () => repository.writeTheme(TARGET, null), {}],
  [
    "a snapshot restored",
    () =>
      prismaSnapshotStore(client).restoreDeck(
        CARDS_DECK.id,
        restoredDeck(CARDS_DECK.id, [deckCard("Arcane Signet")])
      ),
    { cardNames: ["arcane signet"] },
  ],
  [
    "a change set applied",
    applyChangeSet,
    { cardNames: ["opt", "sol ring"], cardCount: 2 },
  ],
  ["a change set taken back", revertChangeSet, { cardNames: ["opt"] }],
];

describe("the search row of a listed deck", () => {
  beforeEach(async () => {
    deckCardsDb.reset([SOL_RING], { ...CARDS_DECK, isPublic: true });
    await syncDeckSearchRows(client, [CARDS_DECK.id]);
  });

  it.each(WRITES)("follows %s", async (_name, write, shows) => {
    const [before] = deckCardsDb.searchRows();

    await write();

    const [after] = deckCardsDb.searchRows();
    expect(after).toMatchObject(shows);
    expect(after).toEqual({ ...rebuilt(), listedAt: before?.listedAt });
    expect(after?.updatedAt).not.toEqual(before?.updatedAt);
  });

  // I-75 6.1 and AC-75-101: nothing is half-written.
  it("undoes the write when it cannot be stored", async () => {
    deckCardsDb.failNextSearchRowWrite();

    await expect(
      repository.addCard(TARGET, newDeckCard("Opt"))
    ).rejects.toThrow("search row write failed");

    expect(deckCardsDb.cards()).toEqual([SOL_RING]);
    expect(deckCardsDb.deck().version).toBe(CARDS_DECK.version);
  });
});

it("a private deck gets no search row from a write", async () => {
  deckCardsDb.reset([SOL_RING]);

  await repository.addCard(TARGET, newDeckCard("Opt"));

  expect(deckCardsDb.searchRows()).toEqual([]);
});
