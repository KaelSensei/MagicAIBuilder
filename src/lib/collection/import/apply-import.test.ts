import { describe, expect, it } from "vitest";
import { MAX_COLLECTION_ROWS } from "@/lib/collection/row-limits";
import { applyImport } from "./apply-import";
import type { ImportChanges } from "./import-changes";
import { aNewCard } from "./testing/import-store-contract";
import { inMemoryImportStore } from "./testing/in-memory-import-store";

const PLAYER = "player-1";
const SOL_RING = aNewCard();
const OPT = aNewCard({
  scryfallId: "00000000-0000-4000-8000-000000000002",
  name: "Opt",
  quantity: 1,
});

/** Sol Ring from 2 to 4 copies, and Opt, new. */
const CHANGES: ImportChanges = {
  create: [OPT],
  update: [{ scryfallId: SOL_RING.scryfallId, foil: false, from: 2, to: 4 }],
};

async function withSolRing(quantity = 2) {
  const harness = inMemoryImportStore();
  await harness.seedCard(PLAYER, { ...SOL_RING, quantity });
  return harness;
}

describe("applyImport", () => {
  it("writes the changes and says how many cards were added and changed", async () => {
    const harness = await withSolRing();

    const outcome = await applyImport({
      store: harness.store,
      userId: PLAYER,
      changes: CHANGES,
    });

    expect(outcome).toEqual({ status: "saved", created: 1, changed: 1 });
    expect(harness.rowsOf(PLAYER)).toEqual([{ ...SOL_RING, quantity: 4 }, OPT]);
  });

  it("writes nothing when a count is not the one the preview showed", async () => {
    const harness = await withSolRing(3);

    const outcome = await applyImport({
      store: harness.store,
      userId: PLAYER,
      changes: CHANGES,
    });

    expect(outcome).toEqual({ status: "collection-changed" });
    expect(harness.rowsOf(PLAYER)).toEqual([{ ...SOL_RING, quantity: 3 }]);
  });

  it("writes nothing when a card the preview showed as owned is gone, or one it showed as new is there", async () => {
    const gone = inMemoryImportStore();
    const there = await withSolRing();
    await there.seedCard(PLAYER, OPT);

    expect(
      await applyImport({ store: gone.store, userId: PLAYER, changes: CHANGES })
    ).toEqual({ status: "collection-changed" });
    expect(
      await applyImport({
        store: there.store,
        userId: PLAYER,
        changes: CHANGES,
      })
    ).toEqual({ status: "collection-changed" });
    expect(gone.rowsOf(PLAYER)).toEqual([]);
    expect(there.rowsOf(PLAYER)).toEqual([SOL_RING, OPT]);
  });

  it("refuses the same request sent twice, so its copies are never added twice", async () => {
    const harness = await withSolRing();
    await applyImport({
      store: harness.store,
      userId: PLAYER,
      changes: CHANGES,
    });

    expect(
      await applyImport({
        store: harness.store,
        userId: PLAYER,
        changes: CHANGES,
      })
    ).toEqual({ status: "collection-changed" });
    expect(harness.rowsOf(PLAYER)).toEqual([{ ...SOL_RING, quantity: 4 }, OPT]);
  });

  it("writes nothing when another write reaches a row while the import runs", async () => {
    const harness = await withSolRing();
    harness.beforeNextWrite(() =>
      harness.setCountElsewhere(PLAYER, { ...SOL_RING, quantity: 9 })
    );

    const outcome = await applyImport({
      store: harness.store,
      userId: PLAYER,
      changes: CHANGES,
    });

    expect(outcome).toEqual({ status: "collection-changed" });
    expect(harness.rowsOf(PLAYER)).toEqual([{ ...SOL_RING, quantity: 9 }]);
  });

  it("leaves the collection as it was when the last write fails", async () => {
    const harness = await withSolRing();
    harness.failNextSetCounts();

    await expect(
      applyImport({ store: harness.store, userId: PLAYER, changes: CHANGES })
    ).rejects.toThrow("connection was lost");
    expect(harness.rowsOf(PLAYER)).toEqual([SOL_RING]);
  });

  it("removes a card at the count the player saw", async () => {
    const harness = await withSolRing();
    await harness.seedCard(PLAYER, OPT);

    const outcome = await applyImport({
      store: harness.store,
      userId: PLAYER,
      changes: { create: [], update: [], remove: [SOL_RING] },
    });

    expect(outcome.status).toBe("saved");
    expect(harness.rowsOf(PLAYER)).toEqual([OPT]);
  });

  it("removes nothing when a card to remove is at another count, or gone", async () => {
    const harness = await withSolRing(3);
    const remove = (card: typeof SOL_RING) =>
      applyImport({
        store: harness.store,
        userId: PLAYER,
        changes: { create: [], update: [], remove: [card] },
      });

    expect(await remove(SOL_RING)).toEqual({ status: "collection-changed" });
    expect(await remove(OPT)).toEqual({ status: "collection-changed" });
    expect(harness.rowsOf(PLAYER)).toEqual([{ ...SOL_RING, quantity: 3 }]);
  });

  it("changes no other player's card", async () => {
    const harness = await withSolRing();
    await harness.seedCard("someone-else", { ...SOL_RING, quantity: 2 });

    await applyImport({
      store: harness.store,
      userId: PLAYER,
      changes: CHANGES,
    });

    expect(harness.rowsOf("someone-else")).toEqual([SOL_RING]);
  });

  it("fills a collection to its last row, and refuses the card past it", async () => {
    const harness = inMemoryImportStore();
    const cardAt = (index: number) => aNewCard({ scryfallId: `card-${index}` });
    const cards = Array.from({ length: MAX_COLLECTION_ROWS - 1 }, (_, index) =>
      cardAt(index)
    );
    await applyImport({
      store: harness.store,
      userId: PLAYER,
      changes: { create: cards, update: [] },
    });
    const adding = (create: ImportChanges["create"]) =>
      applyImport({
        store: harness.store,
        userId: PLAYER,
        changes: { create, update: [] },
      });

    expect(await adding([cardAt(-1), cardAt(-2)])).toEqual({
      status: "collection-full",
    });
    expect((await adding([cardAt(-1)])).status).toBe("saved");
    expect(harness.rowsOf(PLAYER)).toHaveLength(MAX_COLLECTION_ROWS);

    // Two adds at once can leave a row too many (`MAX_COLLECTION_ROWS`): taking cards away still works.
    await harness.seedCard(PLAYER, cardAt(-2));
    const removed = await applyImport({
      store: harness.store,
      userId: PLAYER,
      changes: { create: [], update: [], remove: [cardAt(-2)] },
    });
    expect(removed.status).toBe("saved");
  });
});
