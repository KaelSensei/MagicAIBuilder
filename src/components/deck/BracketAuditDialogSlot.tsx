"use client";
/**
 * Lazy entry to the bracket audit dialog (I-77 slice 2, I-71 slice 7).
 *
 * Deck building (ui). `BracketAuditButton` renders this slot instead of
 * `BracketAuditDialog`, so the `Modal` and the audit body arrive together, in
 * a chunk of their own that loads after the builder's (`perf-budgets.json`).
 * A chunk that fails to load says so in the dialog, with Try again
 * (`OnDemandDialog`).
 *
 * @module deck/BracketAuditDialogSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { BracketAuditDialogProps } from "./BracketAuditDialog";

/** The audit dialog's code, in a chunk of its own. */
export const bracketAuditDialogCode = onDemandPart("BracketAuditDialog", () =>
  import("./BracketAuditDialog").then((module) => module.BracketAuditDialog)
);

/**
 * `BracketAuditDialog`, loaded on demand, with the same props. Until the chunk
 * arrives the dialog renders nothing.
 */
export function BracketAuditDialogSlot(props: BracketAuditDialogProps) {
  const t = useTranslations("deck.bracketAudit");
  return (
    <OnDemandDialog
      part={bracketAuditDialogCode}
      open={props.open}
      title={t("title")}
      onClose={props.onClose}
    >
      {(BracketAuditDialog) => <BracketAuditDialog {...props} />}
    </OnDemandDialog>
  );
}
