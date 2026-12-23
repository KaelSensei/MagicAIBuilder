"use client";
/**
 * Lazy entry to the Stacks view of the main deck (I-71 slice 7).
 *
 * Deck building (ui). `MainZoneContent` renders it once the player chooses the
 * view, so its code stays out of the builder's first load
 * (`perf-budgets.json`).
 *
 * @module deck/StacksViewSlot
 */
import { OnDemandView } from "@/components/deck/OnDemandView";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { StacksView, StacksViewProps } from "./StacksView";

/** The view's code, in a chunk of its own. */
export const stacksViewCode = onDemandPart("StacksView", () =>
  import("./StacksView").then((module) => module.StacksView)
);

interface StacksViewSlotProps extends StacksViewProps {
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof StacksView>;
}

/** The view once its code is here; its place until then. */
export function StacksViewSlot({
  code = stacksViewCode,
  ...view
}: StacksViewSlotProps) {
  return <OnDemandView code={code} view={view} />;
}
