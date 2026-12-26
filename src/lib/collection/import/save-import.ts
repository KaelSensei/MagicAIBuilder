/**
 * Saves a confirmed import and brings the page's collection up to date.
 *
 * Collection context, client. The collection is read again after every answer:
 * it is what the page shows next, and after a lost answer it is the only way to
 * know whether the import was stored. An import is written whole or not at all,
 * so finding every change there means it was.
 *
 * @module collection/import/save-import
 */
import { parseCollectionCard } from "@/lib/collection/parse";
import {
  useCollectionStore,
  whileCollectionSyncs,
} from "@/lib/collection/store";
import type { CollectionCard } from "@/lib/collection/types";
import {
  fetchCollection,
  postImport,
  type ImportAnswer,
} from "./import-client";
import { ownedKey, type ImportPlan } from "./import-plan";

/**
 * What became of an import, with the collection as it is now, or null when it
 * could not be read. `unknown` is a failed import after which it could not:
 * sending it again is safe, since the server refuses changes made twice.
 */
export type SavedImport = (ImportAnswer | { readonly status: "unknown" }) & {
  readonly owned: readonly CollectionCard[] | null;
};

/** The player's stored collection. @throws when it could not be read */
export async function readOwnCollection(): Promise<readonly CollectionCard[]> {
  return parsedRows(await fetchCollection());
}

/** Saves the changes of `plan`. Never rejects. */
export function saveImport(plan: ImportPlan): Promise<SavedImport> {
  return whileCollectionSyncs(async () => {
    const answer = await postImport(plan);
    const owned = await refreshCollection();
    if (answer.status === "saved" && owned === null) {
      useCollectionStore.setState({ loadError: true });
    }
    if (
      owned !== null &&
      mayBeStored(answer) &&
      holdsEveryChange(owned, plan)
    ) {
      const { created, changed } = plan;
      return {
        status: "saved",
        created: created.length,
        changed: changed.length,
        owned,
      };
    }
    if (answer.status === "failed" && owned === null) {
      return { status: "unknown", owned };
    }
    return { ...answer, owned };
  });
}

/**
 * Whether the plan may be in the collection although this answer does not say
 * so: its answer was lost, now or on the attempt before, whose changes the
 * server then refuses to make twice.
 */
function mayBeStored({ status }: ImportAnswer): boolean {
  return status === "failed" || status === "collection-changed";
}

/** Reads the stored collection and shows it on the page. @returns it. @throws when it could not be read */
export async function showStoredCollection(): Promise<
  readonly CollectionCard[]
> {
  const rows = await fetchCollection();
  useCollectionStore.getState().hydrateCollection(rows);
  return parsedRows(rows);
}

/** Shows the stored collection on the page. @returns it, or null when it could not be read */
export async function refreshCollection(): Promise<
  readonly CollectionCard[] | null
> {
  try {
    return await showStoredCollection();
  } catch {
    return null;
  }
}

function parsedRows(rows: readonly unknown[]): readonly CollectionCard[] {
  return rows.flatMap((row) => parseCollectionCard(row) ?? []);
}

function holdsEveryChange(
  owned: readonly CollectionCard[],
  { created, changed }: ImportPlan
): boolean {
  const counts = new Map(owned.map((row) => [ownedKey(row), row.quantity]));
  return [...created, ...changed].every(
    ({ card, to }) => counts.get(ownedKey(card)) === to
  );
}
