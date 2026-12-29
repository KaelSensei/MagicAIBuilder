/**
 * The shared contract of the change set port (ADR 0005): what every `ChangeSetStore` must do, on the
 * fake and on PostgreSQL. Each case applies or reverts for real and reads the rows back.
 *
 * Callers: `change-set-store.test.ts` and `prisma-change-set-store.prisma.test.ts`.
 *
 * @module deck/change-set/testing/change-set-store-contract
 */
import { beforeEach, describe, expect, it } from "vitest";
import type { StoredDeckCard } from "@/lib/deck/deck-repository-port";
import { restoredDeckCards } from "@/lib/deck/snapshot-restore";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import type {
  AppliedChangeSet,
  ApplyCommand,
  ChangeSetStore,
  ReviewedDeck,
} from "@/lib/deck/change-set/change-set-store";
import { planRevert } from "@/lib/deck/change-set/revert-plan";

/** A row to seed, without the columns the database gives. */
export type SeedRow = Omit<StoredDeckCard, "id" | "deckId">;

/** One deck in a store of its own. */
export interface ChangeSetHarness {
  readonly store: ChangeSetStore;
  readonly deckId: string;
  /** The deck's saved snapshots, oldest first. */
  readonly snapshots: () => Promise<
    readonly {
      readonly id: string;
      readonly name: string;
      readonly cardList: unknown;
    }[]
  >;
}

const row = (name: string, overrides: Partial<SeedRow> = {}): SeedRow => ({
  ...newDeckCard(name),
  notes: null,
  ...overrides,
});

const SEED: readonly SeedRow[] = [
  row("Boss", { isCommander: true, category: "commander" }),
  row("Cut Card", {
    notes: "Too slow?",
    zone: "sideboard",
    category: "ramp",
    scryfallId: "an-old-printing",
    price: 12.5,
    priceEur: 10.4,
    power: "2",
    toughness: "3",
    colorIdentity: ["U", "B"],
    isGameChanger: true,
  }),
  row("Plains", {
    quantity: 4,
    typeLine: "Basic Land — Plains",
    category: "land",
    notes: "Full art",
  }),
];

const NEW_PRINTING = {
  scryfallId: "a-new-printing",
  imageUri: "https://img.test/new.jpg",
  artCropUri: "https://img.test/new-art.jpg",
  price: null,
  priceEur: null,
  printingSource: "rule",
};

const byName = (cards: readonly StoredDeckCard[]) =>
  cards.toSorted((a, b) => (a.name < b.name ? -1 : 1));

/**
 * Registers the contract cases.
 *
 * @param seed - stores a new deck with these rows, at any version
 */
export function describeChangeSetStoreContract(
  seed: (cards: readonly SeedRow[]) => Promise<ChangeSetHarness>
): void {
  let harness: ChangeSetHarness;
  let before: ReviewedDeck;

  const deckNow = async (): Promise<ReviewedDeck> => {
    const deck = await harness.store.readDeck(harness.deckId);
    if (deck === null) throw new Error("The deck is gone");
    return deck;
  };
  const idOf = (name: string): string => {
    const card = before.cards.find((held) => held.name === name);
    if (card === undefined) throw new Error(`${name} is not in the deck`);
    return card.id;
  };
  const command = (overrides: Partial<ApplyCommand> = {}): ApplyCommand => ({
    deckId: harness.deckId,
    kind: "completion",
    reviewedVersion: before.version,
    inputsHash: "hash-1",
    ruleVersion: 5,
    snapshotName: "Before completion",
    edit: {
      removeCardIds: [idOf("Cut Card")],
      quantityChanges: [{ cardId: idOf("Plains"), quantity: 12 }],
      addCards: [newDeckCard("Opt"), newDeckCard("Island", { quantity: 10 })],
    },
    ...overrides,
  });
  /** One row in another printing, as a printing rule changes it (I-57 slice 9). */
  const reprint = (
    cardId = idOf("Cut Card")
  ): Pick<ApplyCommand, "kind" | "edit"> => ({
    kind: "printingRule",
    edit: {
      removeCardIds: [],
      quantityChanges: [],
      addCards: [],
      printingChanges: [{ cardId, ...NEW_PRINTING }],
    },
  });
  const apply = async (
    overrides?: Partial<ApplyCommand>
  ): Promise<AppliedChangeSet> => {
    const result = await harness.store.apply(command(overrides));
    if (result.kind !== "applied")
      throw new Error(`Not applied: ${result.kind}`);
    return result.changeSet;
  };
  /** Reverts on the deck as it is; `expectedVersion` stands in for a page left behind. */
  const revert = async (
    changeSet: AppliedChangeSet,
    expectedVersion?: number
  ) => {
    const deck = await deckNow();
    return harness.store.revert({
      deckId: deck.id,
      changeSetId: changeSet.id,
      expectedVersion: expectedVersion ?? deck.version,
      plan: planRevert(changeSet, deck),
    });
  };

  beforeEach(async () => {
    harness = await seed(SEED);
    before = await deckNow();
  });

  describe("apply", () => {
    it("writes every line, moves the version by one and keeps the record", async () => {
      const changeSet = await apply();

      const now = await deckNow();
      expect(now.version).toBe(before.version + 1);
      expect(
        byName(now.cards).map(({ name, quantity }) => `${quantity} ${name}`)
      ).toEqual(["1 Boss", "10 Island", "1 Opt", "12 Plains"]);
      expect(changeSet).toMatchObject({
        deckId: harness.deckId,
        kind: "completion",
        reviewedVersion: before.version,
        appliedVersion: now.version,
        inputsHash: "hash-1",
        ruleVersion: 5,
        beforeSnapshot: { name: "Before completion" },
        revertedAt: null,
      });
      expect(
        changeSet.lines.map(({ action, name }) => `${action} ${name}`)
      ).toEqual(["remove Cut Card", "resize Plains", "add Opt", "add Island"]);
    });

    it("saves the deck as it was before any row changed", async () => {
      const { beforeSnapshot } = await apply();

      const snapshots = await harness.snapshots();
      expect(snapshots).toHaveLength(1);
      expect(snapshots[0]?.id).toBe(beforeSnapshot?.id);
      const saved = restoredDeckCards(before.id, snapshots[0]?.cardList);
      expect(saved).toHaveLength(before.cards.length);
      for (const { id: _, ...card } of before.cards) {
        expect(saved).toContainEqual(card);
      }
    });

    it("gives a row its new printing and leaves its other columns", async () => {
      const changeSet = await apply(reprint());

      const now = await deckNow();
      const cut = before.cards.find(({ name }) => name === "Cut Card");
      expect(now.cards.find(({ name }) => name === "Cut Card")).toEqual({
        ...cut,
        ...NEW_PRINTING,
      });
      expect(changeSet.lines).toMatchObject([
        {
          action: "reprint",
          name: "Cut Card",
          from: { scryfallId: "an-old-printing", price: 12.5, priceEur: 10.4 },
          to: { scryfallId: "a-new-printing", printingSource: "rule" },
        },
      ]);
    });

    it("stores nothing when a new printing names a row that is gone", async () => {
      const result = await harness.store.apply(command(reprint("gone")));

      expect(result).toEqual({ kind: "stale" });
      expect((await deckNow()).version).toBe(before.version);
      expect(await harness.snapshots()).toEqual([]);
    });

    it("stores nothing for a deck that moved on", async () => {
      const result = await harness.store.apply(
        command({ reviewedVersion: before.version + 1 })
      );

      expect(result).toEqual({ kind: "stale" });
      expect(await deckNow()).toEqual(before);
      expect(await harness.snapshots()).toEqual([]);
      expect(await harness.store.newestApplied(before.id)).toBeNull();
    });

    it("stores nothing, not even the snapshot, when a line names a row that is gone", async () => {
      const { edit } = command();
      const result = await harness.store.apply(
        command({
          edit: {
            ...edit,
            quantityChanges: [{ cardId: "gone", quantity: 2 }],
          },
        })
      );

      expect(result).toEqual({ kind: "stale" });
      const now = await deckNow();
      expect({ ...now, cards: byName(now.cards) }).toEqual({
        ...before,
        cards: byName(before.cards),
      });
      expect(await harness.snapshots()).toEqual([]);
    });

    it("answers not-found for an unknown deck", async () => {
      expect(await harness.store.apply(command({ deckId: "nowhere" }))).toEqual(
        {
          kind: "not-found",
        }
      );
    });

    it("lets one of four identical requests through", async () => {
      const results = await Promise.all(
        [1, 2, 3, 4].map(() => harness.store.apply(command()))
      );

      expect(results.map(({ kind }) => kind).toSorted()).toEqual([
        "applied",
        "stale",
        "stale",
        "stale",
      ]);
      expect(await harness.snapshots()).toHaveLength(1);
      const { cards } = await deckNow();
      expect(cards.filter(({ name }) => name === "Opt")).toHaveLength(1);
    });
  });

  describe("reading", () => {
    it("finds a change set by its id and by the version it was reviewed on", async () => {
      const changeSet = await apply();
      const { store, deckId } = harness;

      expect(await store.find(deckId, changeSet.id)).toEqual(changeSet);
      expect(await store.findByReviewedVersion(deckId, before.version)).toEqual(
        changeSet
      );
    });

    it("answers null for another deck's, for an unknown one and for an unknown deck", async () => {
      const { id } = await apply();
      const { store, deckId } = harness;

      expect(await store.find("another-deck", id)).toBeNull();
      expect(await store.find(deckId, "unknown")).toBeNull();
      expect(
        await store.findByReviewedVersion("another-deck", before.version)
      ).toBeNull();
      expect(
        await store.findByReviewedVersion(deckId, before.version + 9)
      ).toBeNull();
      expect(await store.newestApplied("another-deck")).toBeNull();
      expect(await store.readDeck("another-deck")).toBeNull();
    });

    it("answers the newest change set that is not reverted", async () => {
      const first = await apply();
      const second = await apply({
        reviewedVersion: first.appliedVersion,
        edit: {
          removeCardIds: [],
          quantityChanges: [],
          addCards: [newDeckCard("Second")],
        },
      });
      const { store, deckId } = harness;
      expect((await store.newestApplied(deckId))?.id).toBe(second.id);

      await revert(second);
      expect((await store.newestApplied(deckId))?.id).toBe(first.id);

      await revert(first);
      expect(await store.newestApplied(deckId)).toBeNull();
    });
  });

  describe("revert", () => {
    it("gives back every row as it was, ids and every column included", async () => {
      const changeSet = await apply();

      expect(await revert(changeSet)).toEqual({
        kind: "reverted",
        version: before.version + 2,
      });

      const now = await deckNow();
      expect(byName(now.cards)).toEqual(byName(before.cards));
      const record = await harness.store.find(harness.deckId, changeSet.id);
      expect(record?.revertedAt).toBeInstanceOf(Date);
    });

    it("gives a changed printing back, images, price and reason included", async () => {
      const changeSet = await apply(reprint());

      await revert(changeSet);

      expect(byName((await deckNow()).cards)).toEqual(byName(before.cards));
    });

    it("stores nothing for a deck that moved on", async () => {
      const changeSet = await apply();
      const applied = await deckNow();

      expect(await revert(changeSet, before.version)).toEqual({
        kind: "stale",
      });

      expect(await deckNow()).toEqual(applied);
      expect(await harness.store.newestApplied(harness.deckId)).toEqual(
        changeSet
      );
    });

    it("reverts once, however many ask at a time", async () => {
      const changeSet = await apply();

      const results = await Promise.all(
        [1, 2, 3, 4].map(() => revert(changeSet))
      );

      expect(results.map(({ kind }) => kind).toSorted()).toEqual([
        "reverted",
        "stale",
        "stale",
        "stale",
      ]);
      expect(byName((await deckNow()).cards)).toEqual(byName(before.cards));
    });

    it("refuses a change set reverted already, and stores nothing", async () => {
      const changeSet = await apply();
      await revert(changeSet);
      const reverted = await deckNow();

      await expect(revert(changeSet)).rejects.toThrow();

      expect(await deckNow()).toEqual(reverted);
    });
  });
}
