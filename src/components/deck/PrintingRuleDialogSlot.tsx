"use client";
/**
 * The button that applies the player's printing rule to the open deck, and the lazy entry to its
 * dialog (I-57 slice 9, I-71 slice 7).
 *
 * Deck building (ui). The Deck Price panel renders it. The dialog, the review and its client arrive
 * in a chunk of their own, out of the builder's first load (`perf-budgets.json`).
 *
 * @module deck/PrintingRuleDialogSlot
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { useDeckStore } from "@/lib/deck/store";

const printingRuleDialogCode = onDemandPart("PrintingRuleDialog", () =>
  import("./PrintingRuleDialog").then((module) => module.PrintingRuleDialog)
);

/** Mounts the dialog only while it is open, so each opening asks for a fresh review. */
export function PrintingRuleDialogSlot() {
  const t = useTranslations("deck.printingRule");
  const deckId = useDeckStore((state) => state.activeDeckId);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  if (deckId === null) return null;
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t("title")}
      </Button>
      <OnDemandDialog
        part={printingRuleDialogCode}
        open={open}
        title={t("title")}
        onClose={close}
      >
        {(Dialog) => open && <Dialog deckId={deckId} onClose={close} />}
      </OnDemandDialog>
    </>
  );
}
