"use client";
/**
 * Lazy entry to the phone's More sheet (I-71 slice 7): its code arrives in a
 * chunk of its own, once the builder is idle or at the first press, and stays
 * out of the builder's first load (`perf-budgets.json`).
 *
 * @module components/builder/BuilderMoreSheetSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { BuilderMoreSheetProps } from "./BuilderMoreSheet";

/** The sheet's code, in a chunk of its own. */
export const builderMoreSheetCode = onDemandPart("BuilderMoreSheet", () =>
  import("./BuilderMoreSheet").then((module) => module.BuilderMoreSheet)
);

interface BuilderMoreSheetSlotProps extends BuilderMoreSheetProps {
  readonly open: boolean;
}

/** `BuilderMoreSheet`, loaded on demand and mounted only while it is open. */
export function BuilderMoreSheetSlot({
  open,
  ...sheet
}: BuilderMoreSheetSlotProps) {
  const t = useTranslations("builder.actionLabels");
  return (
    <OnDemandDialog
      part={builderMoreSheetCode}
      open={open}
      title={t("moreActions")}
      onClose={sheet.onClose}
    >
      {(BuilderMoreSheet) => open && <BuilderMoreSheet {...sheet} />}
    </OnDemandDialog>
  );
}
