"use client";
/**
 * Lazy entry to the help row of the card search (I-64 slice 10).
 *
 * Deck building (ui), in the builder's first load, so it holds a region and
 * nothing else: the row, its matching and the help index arrive once the player
 * is in the search field (`perf-budgets.json`), before their search has run.
 * Without them the search is what it was, so a failed load says nothing.
 *
 * @module builder/CardSearchHelpSlot
 */
import type { CardSearchHelpRow } from "@/components/help/CardSearchHelpRow";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";

/** The row's code, in a chunk of its own. */
const rowCode = onDemandPart("CardSearchHelpRow", () =>
  import("@/components/help/CardSearchHelpRow").then(
    (module) => module.CardSearchHelpRow
  )
);

interface CardSearchHelpSlotProps {
  /** The card search as the player typed it; empty when they did not type one. */
  readonly typed: string;
  /** Whether the player is searching, which loads the code. */
  readonly wanted: boolean;
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof CardSearchHelpRow>;
}

/** The row, in a region that is always there so that a screen reader hears it come. */
export function CardSearchHelpSlot({
  typed,
  wanted,
  code = rowCode,
}: CardSearchHelpSlotProps) {
  const row = useOnDemandPart(code, wanted);
  return (
    <div aria-live="polite">
      {row.status === "ready" ? <row.value typed={typed} /> : null}
    </div>
  );
}
