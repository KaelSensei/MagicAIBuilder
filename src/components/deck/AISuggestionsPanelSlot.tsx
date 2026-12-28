"use client";
/**
 * Lazy entry to the Stats panel's AI suggestions (I-71 slice 7).
 *
 * Deck building (ui). The builder renders this slot instead of
 * `AISuggestionsPanel`: the panel, its brief, its questions and all that draws
 * an answer stay out of the builder's first load (`perf-budgets.json`). The
 * request and its answer live in the page (`useAISuggestions`), not here.
 *
 * @module deck/AISuggestionsPanelSlot
 */
import { useTranslations } from "next-intl";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { AISuggestionsPanelProps } from "./AISuggestionsPanel";
import { OnDemandPanel } from "./OnDemandPanel";

/** The panel's code, in a chunk of its own. */
export const aiSuggestionsPanelCode = onDemandPart("AISuggestionsPanel", () =>
  import("./PricedSuggestionsPanel").then(
    (module) => module.PricedSuggestionsPanel
  )
);

/** The panel once its code is here; its card and title until then. */
export function AISuggestionsPanelSlot(panel: AISuggestionsPanelProps) {
  const t = useTranslations("deck.ai");
  return (
    <OnDemandPanel
      code={aiSuggestionsPanelCode}
      view={panel}
      standIn={{
        title: t("title"),
        heading: "h2",
        frameClass: "px-3 py-2.5",
        titleClass: "text-sm font-medium text-[var(--text-primary)]",
        heightClass: "min-h-[640px]",
      }}
    />
  );
}
