/** Rebuilding the whole projection from the decks (I-75 slice 1). */
import { describe, expect, it } from "vitest";
import { rebuildPublicDeckSearch } from "./rebuild-public-deck-search";
import { deckForSearch } from "./testing/deck-for-search";
import type { PublicDeckSearchStore } from "./public-deck-search-store";
import {
  inMemoryPublicDeckSearchStore,
  recordingWrites,
} from "./testing/in-memory-public-deck-search-store";

const LISTED = new Date("2026-12-29T09:00:00.000Z");
const REBUILT = new Date("2027-01-15T09:00:00.000Z");

/** Decks `deck-0`, `deck-1`…, and a rebuild over them that records its batches. */
function setUp(decks: number) {
  const store = inMemoryPublicDeckSearchStore(
    Array.from({ length: decks }, (_, index) =>
      deckForSearch({ id: `deck-${index}` })
    )
  );
  const recorded = recordingWrites(store);
  const batches: (readonly string[])[] = [];
  const source = {
    deckIdsAfter: (after: string | null, limit: number) =>
      Promise.resolve(
        [...new Set([...store.decks.keys(), ...store.rows.keys()])]
          .sort((a, b) => a.localeCompare(b))
          .filter((id) => after === null || id > after)
          .slice(0, limit)
      ),
    holding: <Result>(
      deckIds: readonly string[],
      work: (held: PublicDeckSearchStore) => Promise<Result>
    ) => {
      batches.push(deckIds);
      return work(recorded);
    },
  };
  const rebuild = (options: { dryRun?: boolean; batchSize?: number } = {}) =>
    rebuildPublicDeckSearch(source, {
      dryRun: options.dryRun ?? false,
      batchSize: options.batchSize ?? 50,
      now: REBUILT,
    });
  return { store, batches, rebuild, writes: recorded.writes };
}

describe("rebuilding the search rows", () => {
  it("lists every deck that has no row yet", async () => {
    const { store, rebuild } = setUp(2);

    expect(await rebuild()).toEqual({
      added: 2,
      changed: 0,
      removed: 0,
      unchanged: 0,
    });
    expect([...store.rows.values()]).toMatchObject([
      { deckId: "deck-0", listedAt: REBUILT },
      { deckId: "deck-1", listedAt: REBUILT },
    ]);
  });

  it("changes nothing the second time", async () => {
    const { store, rebuild } = setUp(2);
    await rebuild();
    const first = [...store.rows.values()];

    expect(await rebuild()).toEqual({
      added: 0,
      changed: 0,
      removed: 0,
      unchanged: 2,
    });
    expect([...store.rows.values()]).toEqual(first);
  });

  it("sends no write for the decks already in step", async () => {
    const { store, rebuild, writes } = setUp(2);
    await rebuild();
    writes.length = 0;
    expect(await rebuild()).toMatchObject({ unchanged: 2 });
    expect(writes).toEqual([]);

    const [row] = [...store.rows.values()];
    if (!row) throw new Error("Not listed");
    store.rows.set(row.deckId, { ...row, cardCount: 7 });
    await rebuild();
    expect(writes).toEqual([["save", [row.deckId]]]);
  });

  it("corrects a row that fell behind, and keeps its listing day", async () => {
    const { store, rebuild } = setUp(1);
    await rebuild();
    const [row] = [...store.rows.values()];
    if (!row) throw new Error("Not listed");
    store.rows.set(row.deckId, { ...row, cardCount: 7, listedAt: LISTED });

    expect(await rebuild()).toMatchObject({ changed: 1, unchanged: 0 });
    expect(store.rows.get(row.deckId)).toEqual({ ...row, listedAt: LISTED });
  });

  it("removes the row of a deck that is no longer listed", async () => {
    const { store, rebuild } = setUp(1);
    await rebuild();
    store.decks.set("deck-0", deckForSearch({ id: "deck-0", isPublic: false }));

    expect(await rebuild()).toEqual({
      added: 0,
      changed: 0,
      removed: 1,
      unchanged: 0,
    });
    expect(store.rows.size).toBe(0);
  });

  it("leaves out a deck that has no row and should have none", async () => {
    const { store, rebuild } = setUp(1);
    store.decks.set("deck-0", deckForSearch({ id: "deck-0", isPublic: false }));

    expect(await rebuild()).toEqual({
      added: 0,
      changed: 0,
      removed: 0,
      unchanged: 0,
    });
  });

  it("goes through every deck, a batch at a time", async () => {
    const { batches, rebuild } = setUp(5);

    expect(await rebuild({ batchSize: 2 })).toMatchObject({ added: 5 });
    expect(batches).toEqual([
      ["deck-0", "deck-1"],
      ["deck-2", "deck-3"],
      ["deck-4"],
    ]);
  });

  it("counts without writing on a dry run", async () => {
    const { store, rebuild } = setUp(3);

    expect(await rebuild({ dryRun: true })).toMatchObject({ added: 3 });
    expect(store.rows.size).toBe(0);
  });
});
