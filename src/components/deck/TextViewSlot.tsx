"use client";
/**
 * Lazy entry to the Text view of the main deck (I-71 slice 7).
 *
 * Deck building (ui). `MainZoneContent` renders it once the player chooses the
 * view, so its code stays out of the builder's first load
 * (`perf-budgets.json`).
 *
 * @module deck/TextViewSlot
 */
import { OnDemandView } from "@/components/deck/OnDemandView";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { TextView, TextViewProps } from "./TextView";

/** The view's code, in a chunk of its own. */
export const textViewCode = onDemandPart("TextView", () =>
  import("./TextView").then((module) => module.TextView)
);

interface TextViewSlotProps extends TextViewProps {
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof TextView>;
}

/** The view once its code is here; its place until then. */
export function TextViewSlot({
  code = textViewCode,
  ...view
}: TextViewSlotProps) {
  return <OnDemandView code={code} view={view} />;
}
