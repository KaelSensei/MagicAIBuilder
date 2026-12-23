"use client";
/**
 * Lazy entry to the first deck checklist (I-39 functional requirement 5.1, I-71 slice 7), and who
 * is offered it: a guest, or a player with one deck.
 *
 * Identity (`components/onboarding`). The builder renders this slot, so the checklist arrives in a
 * chunk of its own instead of the first load (`perf-budgets.json`), and only for those players.
 *
 * @module onboarding/FirstBuildChecklistSlot
 */
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { deckHoldsACard } from "@/lib/deck/empty-deck";
import { useDeckStore } from "@/lib/deck/store";
import { isFirstDeck } from "@/lib/onboarding/first-deck";
import type { FirstBuildChecklistProps } from "./FirstBuildChecklist";

/** The checklist's code, in a chunk of its own. */
export const firstBuildChecklistCode = onDemandPart("FirstBuildChecklist", () =>
  import("./FirstBuildChecklist").then((module) => module.FirstBuildChecklist)
);

/**
 * `FirstBuildChecklist`, loaded on demand, with the same props.
 *
 * An empty deck has none: the start panel guides it, and the two never show together (3.2). While
 * the code is on its way nothing holds its place, as it sits under the cards and moves none of
 * them. A failed load leaves the builder without it for the visit: every tool it leads to is still
 * there.
 */
export function FirstBuildChecklistSlot(props: FirstBuildChecklistProps) {
  const { deck } = props;
  const isOffered =
    useDeckStore((state) => isFirstDeck(deck.id, state)) &&
    deckHoldsACard(deck);
  const checklist = useOnDemandPart(firstBuildChecklistCode, isOffered);
  if (!isOffered || checklist.status !== "ready") return null;
  return <checklist.value {...props} />;
}
