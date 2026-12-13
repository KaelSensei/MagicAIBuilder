"use client";
/**
 * Lazy entry to the AI deck wizard (I-71 slice 7).
 *
 * Deck building (ui). My Decks renders this slot instead of `DeckWizard`, so
 * the wizard's steps, its build client and its save arrive in a chunk of
 * their own instead of the page's first load (`perf-budgets.json`): the page
 * shows them only after a press on Build with AI.
 *
 * @module deck/DeckWizardSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { DeckWizardProps } from "./DeckWizard";

/** The wizard's code, in a chunk of its own. */
export const deckWizardCode = onDemandPart("DeckWizard", () =>
  import("./DeckWizard").then((module) => module.DeckWizard)
);

/**
 * `DeckWizard`, loaded on demand, with the same props. Its code loads once My
 * Decks is idle; a press before then shows the wizard's loading state, and a
 * chunk that fails says so in the dialog, with Try again (`OnDemandDialog`).
 * Once loaded, the wizard stays mounted while closed, as it was before.
 */
export function DeckWizardSlot(props: DeckWizardProps) {
  const t = useTranslations("deck.wizard");
  return (
    <OnDemandDialog
      part={deckWizardCode}
      open={props.open}
      title={t("title")}
      onClose={props.onClose}
    >
      {(DeckWizard) => <DeckWizard {...props} />}
    </OnDemandDialog>
  );
}
