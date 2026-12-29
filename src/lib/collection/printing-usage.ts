/**
 * Which zones of a deck use one printing, when the deck has builds (I-55 8.1, 8.2): the dialog
 * "Decks using…" of the collection.
 *
 * Collection context, pure. Every zone is told, the sideboard and Considering included, so copies
 * are counted zone by zone. A deck without builds is read from its rows alone (`collection/usage`).
 *
 * @module collection/printing-usage
 */
import {
  rowsInBuild,
  type DeckWithCountedBuilds,
  type StoredRow,
} from "@/lib/deck/builds/build-copies";
import { copiesNeeded, type BuildShare } from "@/lib/deck/builds/copies-needed";

/** The copies of the printing in one zone of a deck. */
export interface PrintingUsage {
  readonly deckId: string;
  readonly deckName: string;
  readonly quantity: number;
  readonly zone: string;
  /** The builds that are the reason for copies the main build does not need; absent for none. */
  readonly builds?: readonly BuildShare[];
}

/** @returns one entry for each zone where a list of the deck has the printing */
export function usageInBuilds(
  { id: deckId, name: deckName, cards, builds }: DeckWithCountedBuilds,
  scryfallId: string
): readonly PrintingUsage[] {
  const byZone = (rows: readonly StoredRow[]) => {
    const copies = new Map<string, number>();
    for (const row of rows) {
      if (row.scryfallId !== scryfallId) continue;
      copies.set(row.zone, (copies.get(row.zone) ?? 0) + row.quantity);
    }
    return copies;
  };
  const needed = copiesNeeded(
    byZone(cards),
    builds.map(({ id, name, assembledSeparately, changes }) => ({
      id,
      name,
      assembledSeparately,
      copies: byZone(rowsInBuild(cards, changes)),
    }))
  );
  return [...needed].map(([zone, { quantity, builds: reasons }]) => ({
    deckId,
    deckName,
    zone,
    quantity,
    ...(reasons.length > 0 && { builds: reasons }),
  }));
}
