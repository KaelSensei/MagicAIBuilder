"use client";
/**
 * Lazy entry to the decklist import dialog (I-71 slice 7, I-62 slice 1).
 *
 * Deck building (ui). The builder page and the header's deck actions render
 * this slot instead of `ImportDialog`, so the decklist parser, the file reader,
 * the URL tab and the card lookups arrive in a chunk of their own instead of
 * the builder's first load (`perf-budgets.json`), as `ExportModalSlot` does
 * for the export.
 *
 * @module deck/ImportDialogSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { ImportDialogProps } from "./ImportDialog";

/** The import dialog's code, in a chunk of its own. */
export const importDialogCode = onDemandPart("ImportDialog", () =>
  import("./ImportDialog").then((module) => module.ImportDialog)
);

/**
 * `ImportDialog`, loaded on demand, with the same props. Its code loads once
 * the page is idle; a press before then shows the dialog's loading state, and
 * a chunk that fails says so in the dialog, with Try again (`OnDemandDialog`).
 * Once loaded, the dialog stays mounted while closed, as it was before.
 */
export function ImportDialogSlot(props: ImportDialogProps) {
  const t = useTranslations("deck.import");
  return (
    <OnDemandDialog
      part={importDialogCode}
      open={props.open}
      title={t("title")}
      onClose={() => props.onOpenChange(false)}
      returnFocusFallback={props.returnFocusFallback}
    >
      {(ImportDialog) => <ImportDialog {...props} />}
    </OnDemandDialog>
  );
}
