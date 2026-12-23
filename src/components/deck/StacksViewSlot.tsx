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
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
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

/**
 * The view, or its place while its code is on its way; when the code fails to
 * load, the place says so, with Try again.
 */
export function StacksViewSlot({
  code = stacksViewCode,
  ...view
}: StacksViewSlotProps) {
  const content = useOnDemandPart(code, true);
  if (content.status === "ready") return <content.value {...view} />;
  if (content.status === "failed") {
    return <OnDemandFailure onRetry={() => void code.load()} />;
  }
  return <div aria-busy="true" className="min-h-24" />;
}
