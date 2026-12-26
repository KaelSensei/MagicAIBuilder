"use client";
/**
 * What an import does to a deck that already holds cards, shown in the
 * import's preview: the list joins the deck, and its commander takes the seat
 * of the one there. A guest who comes from the landing page to import a list
 * may have forgotten the deck this browser keeps (I-39 requirement 1.2).
 *
 * @module components/deck/ImportIntoHeldDeck
 */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ImportNote } from "@/components/deck/ImportNote";
import type { DeckImportPlan } from "@/components/deck/deck-import";
import { deckHoldsACard } from "@/lib/deck/empty-deck";
import { seatsReplaced } from "@/lib/deck/import-replaced-seats";
import { useDeckStore } from "@/lib/deck/store";

/**
 * Names the deck the list joins, and the cards that leave it, or renders
 * nothing over an empty deck. The import's own button confirms it.
 *
 * The deck is read once, as the preview opens: read live, the names would
 * change while the import runs under them.
 *
 * @param plan - what the previewed import adds
 */
export function ImportIntoHeldDeck({
  plan,
}: {
  readonly plan: DeckImportPlan;
}) {
  const t = useTranslations("deck.import.heldDeck");
  const openDeck = useDeckStore((s) =>
    s.activeDeckId ? s.decks[s.activeDeckId] : undefined
  );
  const [deck] = useState(openDeck);
  if (!deck || !deckHoldsACard(deck)) return null;

  const replaced = seatsReplaced(deck, plan.commandZone);
  return (
    <>
      <p>{t("joins", { name: deck.name })}</p>
      {replaced.length > 0 && (
        <ImportNote>{t("replaces", { names: replaced.join("; ") })}</ImportNote>
      )}
    </>
  );
}
