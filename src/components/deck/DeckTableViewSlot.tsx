"use client";
/**
 * Lazy entry to the Table view of the main deck (I-71 slice 7).
 *
 * Deck building (ui). `MainZoneContent` renders it once the player chooses the
 * view, so its code stays out of the builder's first load
 * (`perf-budgets.json`).
 *
 * @module deck/DeckTableViewSlot
 */
import { OnDemandView } from "@/components/deck/OnDemandView";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { DeckTableView, DeckTableViewProps } from "./DeckTableView";

/** The view's code, in a chunk of its own. */
export const deckTableViewCode = onDemandPart("DeckTableView", () =>
  import("./DeckTableView").then((module) => module.DeckTableView)
);

interface DeckTableViewSlotProps extends DeckTableViewProps {
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof DeckTableView>;
}

/** The view once its code is here; its place until then. */
export function DeckTableViewSlot({
  code = deckTableViewCode,
  ...view
}: DeckTableViewSlotProps) {
  return <OnDemandView code={code} view={view} />;
}
