"use client";
/**
 * Lazy entry to the quick-add palette (I-71 slice 7).
 *
 * Card catalog, quick add (I-37). `QuickAddPaletteHost` renders this slot
 * instead of `QuickAddPalette`, so the line, its keys and its results arrive in
 * a chunk of their own instead of the builder's first load
 * (`perf-budgets.json`), as `BulkEditModalSlot` does for Bulk Edit.
 *
 * @module search/QuickAddPaletteSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { QuickAddPaletteProps } from "./QuickAddPalette";

/** The palette's code, in a chunk of its own. */
export const quickAddPaletteCode = onDemandPart("QuickAddPalette", () =>
  import("./QuickAddPalette").then((module) => module.QuickAddPalette)
);

/**
 * `QuickAddPalette`, loaded on demand, with the same props. Its code loads once
 * the builder is idle; a press before then shows the dialog's loading state,
 * and a chunk that fails says so in the dialog, with Try again
 * (`OnDemandDialog`).
 */
export function QuickAddPaletteSlot(props: QuickAddPaletteProps) {
  const t = useTranslations("search.quickAdd");
  return (
    <OnDemandDialog
      part={quickAddPaletteCode}
      open={props.open}
      title={t("title")}
      onClose={() => props.onOpenChange(false)}
    >
      {(QuickAddPalette) => <QuickAddPalette {...props} />}
    </OnDemandDialog>
  );
}
