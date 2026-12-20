/**
 * A deck's rows with what Deck Lab's rules make of each, classified once for every count of the
 * Mana base check that reads them.
 *
 * Context: deck analysis, mana base (I-58). Pure. It is a module of its own because the builder's
 * first load needs the classified rows but not the counts made from them
 * (`colour-land-sources.ts`, `colour-partial-sources.ts`), which stay in the panel's chunk.
 * Not responsible for: the rules themselves (`deck-lab/classify-card.ts`).
 *
 * @module deck/classified-rows
 */
import { classifyCard } from "@/lib/deck-lab/classify-card";
import type { LabCard } from "@/lib/deck-lab/types";

import type { DeckCard } from "./types";

/** A main-deck row and what Deck Lab's rules make of it, classified once per check. */
export interface ClassifiedRow {
  readonly row: DeckCard;
  readonly lab: LabCard;
}

/**
 * Classifies each row once, for every count that reads Deck Lab's facts.
 *
 * @example
 * classifyRows([forestRow]); // → [{ row: forestRow, lab: { kind: "land", … } }]
 *
 * @param library - the rows to classify
 */
export function classifyRows(
  library: readonly DeckCard[]
): readonly ClassifiedRow[] {
  return library.map((row) => ({ row, lab: classifyCard(row) }));
}
