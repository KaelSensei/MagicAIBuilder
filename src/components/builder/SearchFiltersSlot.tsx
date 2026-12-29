"use client";
/**
 * Lazy entry to the search filters (I-71 slice 7).
 *
 * Deck building (ui). The builder opens with its filters folded, so their code stays out of its
 * first load (`perf-budgets.json`) and warms up once the page is idle.
 *
 * @module builder/SearchFiltersSlot
 */
import { OnDemandView } from "@/components/deck/OnDemandView";
import type {
  SearchFilters,
  SearchFiltersProps,
} from "@/components/search/SearchFilters";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";

/** The filters' code, in a chunk of its own. */
export const searchFiltersCode = onDemandPart("SearchFilters", () =>
  import("@/components/search/SearchFilters").then(
    (module) => module.SearchFilters
  )
);

interface SearchFiltersSlotProps extends SearchFiltersProps {
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof SearchFilters>;
}

/** The filters once their code is here; their place until then. */
export function SearchFiltersSlot({
  code = searchFiltersCode,
  ...view
}: SearchFiltersSlotProps) {
  return <OnDemandView code={code} view={view} />;
}
