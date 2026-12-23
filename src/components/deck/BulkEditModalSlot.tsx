"use client";
/**
 * Lazy entry to the Bulk Edit dialog (I-71 slice 7).
 *
 * Deck building (ui). `BulkEditButton` renders this slot instead of
 * `BulkEditModal`, so the decklist parser, the edit planner and the card
 * lookups arrive in a chunk of their own instead of the builder's first load
 * (`perf-budgets.json`), as `ImportDialogSlot` does for the import.
 *
 * @module deck/BulkEditModalSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { BulkEditModalProps } from "./BulkEditModal";

/** The Bulk Edit dialog's code, in a chunk of its own. */
export const bulkEditModalCode = onDemandPart("BulkEditModal", () =>
  import("./BulkEditModal").then((module) => module.BulkEditModal)
);

/**
 * `BulkEditModal`, loaded on demand, with the same props. Its code loads once
 * the builder is idle; a press before then shows the dialog's loading state,
 * and a chunk that fails says so in the dialog, with Try again
 * (`OnDemandDialog`). Once loaded, the dialog stays mounted while closed, so a
 * save still running when the player closes it finishes as before.
 */
export function BulkEditModalSlot(props: BulkEditModalProps) {
  const t = useTranslations("deck.bulkEdit");
  return (
    <OnDemandDialog
      part={bulkEditModalCode}
      open={props.open}
      title={t("title", { name: props.deck.name })}
      onClose={() => props.onOpenChange(false)}
    >
      {(BulkEditModal) => <BulkEditModal {...props} />}
    </OnDemandDialog>
  );
}
