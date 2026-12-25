"use client";
/**
 * Lazy entry to the "Add to another deck…" picker (I-71 slice 7).
 *
 * Deck building (ui). `CardRowMoreMenu` renders this slot while the picker is
 * open, and loads its code as soon as the menu that leads to it opens, so the
 * picker stays out of the builder's first load (`perf-budgets.json`).
 *
 * @module deck/AddToOtherDeckDialogSlot
 */
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { AddToOtherDeckDialog } from "./AddToOtherDeckDialog";

/** The picker's code, in a chunk of its own. */
export const addToOtherDeckDialogCode = onDemandPart(
  "AddToOtherDeckDialog",
  () =>
    import("./AddToOtherDeckDialog").then(
      (module) => module.AddToOtherDeckDialog
    )
);

/** `AddToOtherDeckDialog`, loaded on demand and open for as long as it is rendered. */
export function AddToOtherDeckDialogSlot(
  picker: ComponentProps<typeof AddToOtherDeckDialog>
) {
  const t = useTranslations("builder.rowAddElsewhere");
  const name = useLocalizedDeckName(picker.card.name);
  return (
    <OnDemandDialog
      part={addToOtherDeckDialogCode}
      open
      title={t("dialogTitle", { name })}
      onClose={picker.onClose}
    >
      {(AddToOtherDeckDialog) => <AddToOtherDeckDialog {...picker} />}
    </OnDemandDialog>
  );
}
