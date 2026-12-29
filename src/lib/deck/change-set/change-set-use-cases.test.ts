/**
 * Applying a reviewed change set once, and taking it back without losing a later edit (I-58
 * requirements 7.3 to 7.5). Sociable: the use cases, the revert plan and the in-memory store, which
 * passes the same contract as PostgreSQL.
 */
import { describe, expect, it, vi } from "vitest";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import type { ChangeSetEdit } from "./change-set";
import {
  applyChangeSet,
  newestRevertible,
  revertChangeSet,
  type ApplyRequest,
} from "./change-set-use-cases";
import { aReviewedDeck } from "./testing/a-reviewed-deck";
import { inMemoryChangeSetStore } from "./testing/in-memory-change-set-store";

type Refused = { readonly kind: "refused" };

const PLAINS = {
  ...newDeckCard("Plains", { quantity: 4, typeLine: "Basic Land — Plains" }),
  notes: null,
};
const EDIT: ChangeSetEdit = {
  removeCardIds: [],
  quantityChanges: [{ cardId: "row-Plains", quantity: 12 }],
  addCards: [newDeckCard("Opt"), newDeckCard("Ponder")],
};

const setUp = () => inMemoryChangeSetStore(aReviewedDeck([PLAINS]));
type Store = ReturnType<typeof setUp>;

const request = (
  overrides: Partial<ApplyRequest<Refused>> = {}
): ApplyRequest<Refused> => ({
  deckId: "deck-1",
  kind: "completion",
  reviewedVersion: 7,
  inputsHash: "hash-1",
  ruleVersion: 5,
  snapshotName: "Before completion",
  plan: () => Promise.resolve({ kind: "ready", edit: EDIT }),
  ...overrides,
});

async function appliedOn(store: Store) {
  const result = await applyChangeSet(request(), store);
  if (result.kind !== "applied") throw new Error(result.kind);
  return result.changeSet;
}

const names = async (store: Store) => {
  const deck = await store.readDeck("deck-1");
  return deck?.cards.map(({ name, quantity }) => `${quantity} ${name}`);
};
const addByHand = (store: Store) =>
  store.editCards((cards) => [
    ...cards,
    { ...newDeckCard("By Hand"), id: "by-hand", deckId: "deck-1", notes: null },
  ]);

describe("applying", () => {
  it("writes the lines planned on the reviewed deck", async () => {
    const store = setUp();

    const changeSet = await appliedOn(store);

    expect(await names(store)).toEqual(["12 Plains", "1 Opt", "1 Ponder"]);
    expect(changeSet).toMatchObject({ reviewedVersion: 7, appliedVersion: 8 });
  });

  it("plans and writes nothing on a deck that changed since the review", async () => {
    const store = setUp();
    addByHand(store);
    const plan = vi.fn();

    expect(await applyChangeSet(request({ plan }), store)).toEqual({
      kind: "stale",
    });

    expect(plan).not.toHaveBeenCalled();
    expect(await names(store)).toEqual(["4 Plains", "1 By Hand"]);
    expect(store.snapshots()).toEqual([]);
  });

  it("writes nothing when the deck changes while the lines are planned", async () => {
    const store = setUp();
    store.beforeNextWrite(() => addByHand(store));

    expect(await applyChangeSet(request(), store)).toEqual({ kind: "stale" });

    expect(await names(store)).toEqual(["4 Plains", "1 By Hand"]);
  });

  it("answers the refusal of the plan, and writes nothing", async () => {
    const store = setUp();
    const plan = () => Promise.resolve<Refused>({ kind: "refused" });

    expect(await applyChangeSet(request({ plan }), store)).toEqual({
      kind: "refused",
    });

    expect(await names(store)).toEqual(["4 Plains"]);
  });

  it("applies the same request once, however often it comes", async () => {
    const store = setUp();
    const first = await appliedOn(store);

    expect(await appliedOn(store)).toEqual(first);
    addByHand(store);
    expect(await appliedOn(store)).toEqual(first);

    expect(await names(store)).toEqual([
      "12 Plains",
      "1 Opt",
      "1 Ponder",
      "1 By Hand",
    ]);
    expect(store.snapshots()).toHaveLength(1);
  });

  it("applies once when two tabs press at the same time", async () => {
    const store = setUp();

    const [one, two] = await Promise.all([appliedOn(store), appliedOn(store)]);

    expect(one).toEqual(two);
    expect(await names(store)).toEqual(["12 Plains", "1 Opt", "1 Ponder"]);
  });

  it("refuses other cards for a version that already took a change set", async () => {
    const store = setUp();
    await appliedOn(store);

    expect(
      await applyChangeSet(request({ inputsHash: "hash-2" }), store)
    ).toEqual({ kind: "stale" });
  });

  it("does not call a change set applied once it was taken back", async () => {
    const store = setUp();
    const { id: changeSetId } = await appliedOn(store);
    await revertChangeSet(
      { deckId: "deck-1", changeSetId, expectedVersion: 8 },
      store
    );

    expect(await applyChangeSet(request(), store)).toEqual({ kind: "stale" });
  });

  it("answers not-found for a deck that is gone", async () => {
    expect(await applyChangeSet(request({ deckId: "gone" }), setUp())).toEqual({
      kind: "not-found",
    });
  });
});

describe("taking back", () => {
  const revert = (store: Store, changeSetId: string, expectedVersion: number) =>
    revertChangeSet({ deckId: "deck-1", changeSetId, expectedVersion }, store);

  it("gives the deck back as it was", async () => {
    const store = setUp();
    const { id, appliedVersion } = await appliedOn(store);

    expect(await revert(store, id, appliedVersion)).toEqual({
      kind: "reverted",
      kept: [],
    });

    expect(await names(store)).toEqual(["4 Plains"]);
  });

  it("writes nothing on a changed deck before the player read what would happen", async () => {
    const store = setUp();
    const { id, appliedVersion } = await appliedOn(store);
    store.editCards((cards) =>
      cards.map((card) =>
        card.name === "Opt" ? { ...card, notes: "Keep" } : card
      )
    );
    addByHand(store);
    const changed = await names(store);

    const first = await revert(store, id, appliedVersion);

    expect(first).toEqual({
      kind: "changed",
      preview: {
        version: 10,
        moves: [
          { name: "Plains", from: 12, to: 4 },
          { name: "Ponder", from: 1, to: 0 },
        ],
        kept: [{ name: "Opt", why: "edited" }],
      },
    });
    expect(await names(store)).toEqual(changed);

    expect(await revert(store, id, 10)).toEqual({
      kind: "reverted",
      kept: [{ name: "Opt", why: "edited" }],
    });
    expect(await names(store)).toEqual(["4 Plains", "1 Opt", "1 By Hand"]);
  });

  it("previews again when the deck changes between the reading and the press", async () => {
    const store = setUp();
    const { id, appliedVersion } = await appliedOn(store);
    store.beforeNextWrite(() => addByHand(store));

    expect(await revert(store, id, appliedVersion)).toMatchObject({
      kind: "changed",
      preview: { version: 9 },
    });

    expect(await names(store)).toContain("1 Opt");
  });

  it("reverts once, and says so again when asked again", async () => {
    const store = setUp();
    const { id, appliedVersion } = await appliedOn(store);

    const both = await Promise.all([
      revert(store, id, appliedVersion),
      revert(store, id, appliedVersion),
    ]);

    expect(both).toEqual([
      { kind: "reverted", kept: [] },
      { kind: "reverted", kept: [] },
    ]);
    expect((await store.readDeck("deck-1"))?.version).toBe(9);
  });

  it("answers not-found for an unknown change set and for another deck's", async () => {
    const store = setUp();
    const { id: changeSetId } = await appliedOn(store);

    expect(await revert(store, "unknown", 8)).toEqual({ kind: "not-found" });
    expect(
      await revertChangeSet(
        { deckId: "deck-2", changeSetId, expectedVersion: 8 },
        store
      )
    ).toEqual({ kind: "not-found" });
  });
});

describe("the newest change set to take back", () => {
  it("is null for a deck that never took one", async () => {
    expect(await newestRevertible("deck-1", setUp())).toBeNull();
  });

  it("comes with what taking it back would do now", async () => {
    const store = setUp();
    const changeSet = await appliedOn(store);
    addByHand(store);

    expect(await newestRevertible("deck-1", store)).toEqual({
      changeSet,
      preview: {
        version: 9,
        moves: [
          { name: "Plains", from: 12, to: 4 },
          { name: "Opt", from: 1, to: 0 },
          { name: "Ponder", from: 1, to: 0 },
        ],
        kept: [],
      },
    });
  });

  it("is null once the player took every line out by hand", async () => {
    const store = setUp();
    await appliedOn(store);
    store.editCards((cards) =>
      cards
        .filter(({ name }) => name === "Plains")
        .map((card) => ({ ...card, quantity: 4 }))
    );

    expect(await newestRevertible("deck-1", store)).toBeNull();
  });
});
