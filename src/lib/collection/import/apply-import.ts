/**
 * Applies the changes a player confirmed on the import preview, all of them or
 * none (I-26 requirements 3 and 6).
 *
 * Collection context, application. Each change carries the count the preview
 * showed. When one of them is no longer the stored count, the player confirmed a
 * preview that is not true any more, so nothing is written and they are shown
 * the new one. The same check makes a request sent twice harmless. A precon's
 * box is added and taken back through here too (`precon-box/`, I-17).
 *
 * @module collection/import/apply-import
 */
import { MAX_COLLECTION_ROWS } from "@/lib/collection/row-limits";
import type { CollectionChanges } from "./import-changes";
import { ownedKey } from "./import-plan";
import {
  CollectionChangedError,
  type CollectionImportStore,
  type StoredCount,
} from "./import-store";

/** What became of an import. Only `saved` has written anything. */
export type ImportOutcome =
  | {
      readonly status: "saved";
      /** Cards the player did not own before. */
      readonly created: number;
      /** Owned cards whose count changed. */
      readonly changed: number;
    }
  /** The collection is not the one the preview was made from. */
  | { readonly status: "collection-changed" }
  /** The new cards would pass {@link MAX_COLLECTION_ROWS}. */
  | { readonly status: "collection-full" };

/**
 * @param input.userId - the signed-in player: only their rows are read and written
 * @param input.changes - each card once
 * @throws when the store fails; nothing is written then
 */
export async function applyImport({
  store,
  userId,
  changes,
}: {
  readonly store: CollectionImportStore;
  readonly userId: string;
  readonly changes: CollectionChanges;
}): Promise<ImportOutcome> {
  try {
    return await store.atomically(userId, async (rows) => {
      const stored = await rows.read();
      if (!isAsPreviewed(stored, changes)) {
        return { status: "collection-changed" };
      }
      const { length: added } = changes.create;
      if (added > 0 && stored.length + added > MAX_COLLECTION_ROWS) {
        return { status: "collection-full" };
      }
      await rows.create(changes.create);
      await rows.setCounts(changes.update);
      await rows.remove(changes.remove ?? []);
      return {
        status: "saved",
        created: changes.create.length,
        changed: changes.update.length,
      };
    });
  } catch (error) {
    if (error instanceof CollectionChangedError) {
      return { status: "collection-changed" };
    }
    throw error;
  }
}

/** Whether every new card is still absent, and every changed or removed one still at the count the preview showed. */
function isAsPreviewed(
  stored: readonly StoredCount[],
  { create, update, remove = [] }: CollectionChanges
): boolean {
  const counts = new Map(stored.map((row) => [ownedKey(row), row.quantity]));
  return (
    create.every((card) => !counts.has(ownedKey(card))) &&
    update.every((change) => counts.get(ownedKey(change)) === change.from) &&
    remove.every((card) => counts.get(ownedKey(card)) === card.quantity)
  );
}
