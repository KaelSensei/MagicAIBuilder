"use client";
/**
 * The two ways to start a deck from the title row of My Decks: the AI wizard
 * and New Deck.
 *
 * Deck building (ui). It holds no state: the page owns the wizard and the
 * creation.
 *
 * @module deck/DecksHomeActions
 */
import { useTranslations } from "next-intl";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface DecksHomeActionsProps {
  readonly onOpenWizard: () => void;
  readonly onNewDeck: () => void;
  readonly disableNewDeck: boolean;
  /** A creation is in flight: the icon of New Deck turns into a spinner. */
  readonly isCreating: boolean;
}

/** Build with AI, then New Deck, the page's one filled button. */
export function DecksHomeActions({
  onOpenWizard,
  onNewDeck,
  disableNewDeck,
  isCreating,
}: DecksHomeActionsProps) {
  const t = useTranslations("deck");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" onClick={onOpenWizard}>
        {t("controls.buildWithAI")}
      </Button>
      <Button onClick={onNewDeck} disabled={disableNewDeck}>
        {isCreating ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Plus className="h-4 w-4" aria-hidden="true" />
        )}
        {t("controls.newDeck")}
      </Button>
    </div>
  );
}
