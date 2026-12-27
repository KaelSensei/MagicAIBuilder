"use client";
/**
 * Lazy entry to the owned substitute of a deck row (I-76 slice 10).
 *
 * Deck building (ui). `CardRowMoreMenu` renders this slot while the dialog is open, and loads its
 * code as soon as the menu that leads to it opens, so it stays out of the builder's first load
 * (`perf-budgets.json`).
 *
 * @module deck/SubstituteDialogSlot
 */
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { SubstituteDialog } from "./SubstituteDialog";

/** The dialog's code, in a chunk of its own. */
export const substituteDialogCode = onDemandPart("SubstituteDialog", () =>
  import("./SubstituteDialog").then((module) => module.SubstituteDialog)
);

/** `SubstituteDialog`, loaded on demand and open for as long as it is rendered. */
export function SubstituteDialogSlot(
  dialog: ComponentProps<typeof SubstituteDialog>
) {
  const t = useTranslations("deck.substitute");
  const name = useLocalizedDeckName(dialog.card.name);
  return (
    <OnDemandDialog
      part={substituteDialogCode}
      open
      title={t("title", { name })}
      onClose={dialog.onClose}
    >
      {(SubstituteDialog) => <SubstituteDialog {...dialog} />}
    </OnDemandDialog>
  );
}
