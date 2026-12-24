"use client";
/**
 * Lazy entry to the By Set search field (I-71 slice 7).
 *
 * Deck building (ui). The builder opens on the Name tab, so this field's code stays out of its
 * first load (`perf-budgets.json`) and warms up once the page is idle.
 *
 * @module builder/SetAutocompleteSlot
 */
import { OnDemandView } from "@/components/deck/OnDemandView";
import type {
  SetAutocomplete,
  SetAutocompleteProps,
} from "@/components/search/SetAutocomplete";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";

/** The field's code, in a chunk of its own. */
export const setAutocompleteCode = onDemandPart("SetAutocomplete", () =>
  import("@/components/search/SetAutocomplete").then(
    (module) => module.SetAutocomplete
  )
);

interface SetAutocompleteSlotProps extends SetAutocompleteProps {
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof SetAutocomplete>;
}

/** The field once its code is here; its place until then. */
export function SetAutocompleteSlot({
  code = setAutocompleteCode,
  ...view
}: SetAutocompleteSlotProps) {
  return <OnDemandView code={code} view={view} />;
}
