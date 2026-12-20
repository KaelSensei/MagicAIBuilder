"use client";
/**
 * The button that adds a number of one basic land to the deck, then takes them back (I-76
 * requirement 6.2).
 *
 * Deck building (ui). The add writes one new row through the deck's own route, beside any row of the
 * same basic the deck holds, so the undo removes exactly what was added. One button does both in
 * turn, so keyboard focus stays on it.
 *
 * @module deck/DeckCompletionBasicsButton
 */
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { addCard, removeCard } from "@/lib/db/deck-api";
import type { BasicLandCount } from "@/lib/deck/basic-land-split";
import { useDeckStore } from "@/lib/deck/store";
import { makeDeckCard } from "@/lib/deck/store-card-faces";
import { addCardPayload } from "@/lib/deck/store-factories";
import { getCardByName } from "@/lib/scryfall/client";

interface DeckCompletionBasicsButtonProps extends BasicLandCount {
  readonly deckId: string;
}

/** Adds `count` copies of the basic in one write; once they are in, undoes it. */
export function DeckCompletionBasicsButton({
  deckId,
  name,
  count,
}: DeckCompletionBasicsButtonProps) {
  const t = useTranslations("deck.completion.basics");
  const reloadDeck = useDeckStore((state) => state.reloadDeckOnNextOpen);
  const basics = t("number", { name, count });
  const add = useMutation({
    mutationFn: async () => {
      const card = makeDeckCard(await getCardByName(name));
      return addCard({ deckId }, addCardPayload({ ...card, quantity: count }));
    },
    // The builder may hold this deck without the row just written.
    onSuccess: () => reloadDeck(deckId),
  });
  const undo = useMutation({
    mutationFn: (rowId: string) => removeCard({ deckId }, rowId),
    onSuccess: () => {
      add.reset();
      reloadDeck(deckId);
    },
  });
  const addedRow = add.data?.id;

  return (
    <div className="shrink-0 space-y-1">
      <Button
        variant="secondary"
        disabled={add.isPending || undo.isPending}
        onClick={() =>
          addedRow === undefined ? add.mutate() : undo.mutate(addedRow)
        }
      >
        {t(addedRow === undefined ? "add" : "undo", { basics })}
      </Button>
      <output className="block">
        {addedRow !== undefined && t("added", { basics })}
      </output>
      {add.isError && <p role="alert">{t("addFailed", { basics })}</p>}
      {undo.isError && <p role="alert">{t("undoFailed", { basics })}</p>}
    </div>
  );
}
