"use client";
/**
 * Lazy entry to the Rule 0 sheet's form (I-15 slice 1, I-71 slice 7).
 *
 * Deck building (ui). `RuleZeroSheetSection` renders it once the player has opened the sheet and it
 * has loaded, so the form stays out of the builder's first load (`perf-budgets.json`).
 *
 * @module deck/RuleZeroSheetEditorSlot
 */
import { OnDemandView } from "@/components/deck/OnDemandView";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type {
  RuleZeroSheetEditor,
  RuleZeroSheetEditorProps,
} from "./RuleZeroSheetEditor";

/** The form's code, in a chunk of its own. */
export const ruleZeroSheetEditorCode = onDemandPart("RuleZeroSheetEditor", () =>
  import("./RuleZeroSheetEditor").then((module) => module.RuleZeroSheetEditor)
);

interface RuleZeroSheetEditorSlotProps extends RuleZeroSheetEditorProps {
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof RuleZeroSheetEditor>;
}

/** The form once its code is here; its place until then. */
export function RuleZeroSheetEditorSlot({
  code = ruleZeroSheetEditorCode,
  ...view
}: RuleZeroSheetEditorSlotProps) {
  return <OnDemandView code={code} view={view} />;
}
