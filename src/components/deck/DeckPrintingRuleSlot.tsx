"use client";
/**
 * Which printing rule the open deck follows, and the button that changes it (I-57 slice 10,
 * requirement 5.1).
 *
 * Deck building (ui), in the Deck Price panel: the builder's title bar has no room for it. The line
 * keeps its height while the answer loads. The dialog arrives in a chunk of its own, out of the
 * builder's first load (`perf-budgets.json`). A guest has no rule and sees nothing here.
 *
 * @module deck/DeckPrintingRuleSlot
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { useDeckPrintingRules } from "@/hooks/useDeckPrintingRules";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import {
  ruleInForce,
  type DeckPrintingRules,
} from "@/lib/printing/deck-printing-rule";

const dialogCode = onDemandPart("DeckPrintingRuleDialog", () =>
  import("./DeckPrintingRuleDialog").then(
    (module) => module.DeckPrintingRuleDialog
  )
);

/** The line and the button of a signed-in player's deck. */
export function DeckPrintingRuleSlot() {
  const deckId = useDeckStore((state) => state.activeDeckId);
  return deckId === null || isGuestDeckId(deckId) ? null : (
    <DeckRule key={deckId} deckId={deckId} />
  );
}

/** What the line says: the rule in force, or why it is not known. */
function inForceOf(rules: DeckPrintingRules | undefined, isError: boolean) {
  if (rules) return ruleInForce(rules);
  return isError ? "unknown" : "loading";
}

function DeckRule({ deckId }: { readonly deckId: string }) {
  const t = useTranslations("deck.ownPrintingRule");
  const { data, isError } = useDeckPrintingRules(deckId);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const inForce = inForceOf(data, isError);
  return (
    <div className="space-y-2">
      <p className="flex justify-between gap-2 text-xs whitespace-nowrap text-[var(--text-secondary)]">
        {t("label")}{" "}
        <span className="text-[var(--text-primary)]">
          {t(`inForce.${inForce}`)}
        </span>
      </p>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t("title")}
      </Button>
      <OnDemandDialog
        part={dialogCode}
        open={open}
        title={t("title")}
        onClose={close}
      >
        {(Dialog) => open && <Dialog deckId={deckId} onClose={close} />}
      </OnDemandDialog>
    </div>
  );
}
