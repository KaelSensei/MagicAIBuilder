/**
 * Recomputes every search row from the decks: the first fill, and the repair after a rule changes.
 *
 * Community context, I-75 slice 1. A row holds nothing a deck does not, but `listedAt`: a rebuild
 * keeps the day a stored row has, and dates a missing one from the rebuild. A ban or a Game Changer
 * list that changes is a reason to run it, as no deck is written then.
 *
 * @module community/deck-search/rebuild-public-deck-search
 */
import { isDeepStrictEqual } from "node:util";
import {
  publicDeckSearchRow,
  type PublicDeckSearchRow,
} from "./public-deck-search-row";
import type {
  PublicDeckSearchStore,
  StoredPublicDeckSearchRow,
} from "./public-deck-search-store";
import { syncPublicDeckSearch } from "./sync-public-deck-search";

/** Where a rebuild finds the decks, and how it holds them. */
export interface PublicDeckSearchRebuildSource {
  /** The next decks, by id, that may have a row or need one. */
  deckIdsAfter(after: string | null, limit: number): Promise<readonly string[]>;
  /** Runs `work` in one transaction that holds these decks, so no save lands under it. */
  holding<Result>(
    deckIds: readonly string[],
    work: (store: PublicDeckSearchStore) => Promise<Result>
  ): Promise<Result>;
}

/** How to run a rebuild. */
export interface RebuildOptions {
  /** Counts what would change and writes nothing. */
  readonly dryRun: boolean;
  /** Decks held at a time; at least one. */
  readonly batchSize: number;
  /** The listing day of the decks it adds. */
  readonly now: Date;
}

/** How many rows a rebuild added, corrected, removed and left alone. */
export interface RebuildTally {
  readonly added: number;
  readonly changed: number;
  readonly removed: number;
  readonly unchanged: number;
}

/** What a rebuild does to the row of one deck; null when there is none and should be none. */
function changeOf(
  expected: PublicDeckSearchRow | undefined,
  stored: StoredPublicDeckSearchRow | undefined
): keyof RebuildTally | null {
  if (!stored) return expected ? "added" : null;
  if (!expected) return "removed";
  const isSame = isDeepStrictEqual(
    { ...expected, listedAt: stored.listedAt },
    stored
  );
  return isSame ? "unchanged" : "changed";
}

/** Brings the rows of one batch in step, and tells what each deck needed. */
async function rebuildBatch(
  store: PublicDeckSearchStore,
  deckIds: readonly string[],
  { dryRun, now }: RebuildOptions
): Promise<readonly (keyof RebuildTally)[]> {
  const decks = await store.readDecks(deckIds);
  const expected = new Map(
    decks.flatMap((deck) => {
      const row = publicDeckSearchRow(deck);
      return row ? [[row.deckId, row] as const] : [];
    })
  );
  const stored = new Map(
    (await store.readRows(deckIds)).map((row) => [row.deckId, row])
  );
  const changes = deckIds.flatMap((deckId) => {
    const change = changeOf(expected.get(deckId), stored.get(deckId));
    return change ? [{ deckId, change }] : [];
  });
  const stale = changes.filter(({ change }) => change !== "unchanged");
  if (!dryRun) {
    await syncPublicDeckSearch(
      store,
      stale.map(({ deckId }) => deckId),
      now
    );
  }
  return changes.map(({ change }) => change);
}

/**
 * Gives every deck the search row it should have. Safe to repeat and to stop: each batch is stored
 * whole, and a second run finds nothing to change.
 *
 * @returns the count of each change, over all the batches
 * @throws when the database does; the batches before stay stored
 */
export async function rebuildPublicDeckSearch(
  source: PublicDeckSearchRebuildSource,
  options: RebuildOptions
): Promise<RebuildTally> {
  const tally = { added: 0, changed: 0, removed: 0, unchanged: 0 };
  let after: string | null = null;
  for (;;) {
    const deckIds: readonly string[] = await source.deckIdsAfter(
      after,
      options.batchSize
    );
    const last = deckIds.at(-1);
    if (last === undefined) return tally;
    const changes = await source.holding(deckIds, (store) =>
      rebuildBatch(store, deckIds, options)
    );
    for (const change of changes) tally[change] += 1;
    after = last;
  }
}
