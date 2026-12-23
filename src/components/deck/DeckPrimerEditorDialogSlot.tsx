"use client";
/**
 * Lazy entry to the primer editor (I-71 slice 7).
 *
 * Deck building (ui). `DeckDescriptionEditor` renders this slot instead of
 * `DeckPrimerEditorDialog`, so the Markdown reader, the card mentions and the
 * preview arrive in a chunk of their own instead of the builder's first load
 * (`perf-budgets.json`).
 *
 * @module deck/DeckPrimerEditorDialogSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { DeckPrimerEditorDialogProps } from "./DeckPrimerEditorDialog";

/** The primer editor's code, in a chunk of its own. */
export const deckPrimerEditorDialogCode = onDemandPart(
  "DeckPrimerEditorDialog",
  () =>
    import("./DeckPrimerEditorDialog").then(
      (module) => module.DeckPrimerEditorDialog
    )
);

/**
 * `DeckPrimerEditorDialog`, loaded on demand, with the same props. Its code
 * loads once the builder is idle; a press before then shows the dialog's
 * loading state, and a chunk that fails says so in the dialog, with Try again
 * (`OnDemandDialog`). However the player leaves that state, nothing was typed
 * yet, so it cancels: it never saves.
 */
export function DeckPrimerEditorDialogSlot(props: DeckPrimerEditorDialogProps) {
  const t = useTranslations("deck.description");
  return (
    <OnDemandDialog
      part={deckPrimerEditorDialogCode}
      open={props.open}
      title={t("edit")}
      onClose={props.onCancel}
    >
      {(DeckPrimerEditorDialog) => <DeckPrimerEditorDialog {...props} />}
    </OnDemandDialog>
  );
}
