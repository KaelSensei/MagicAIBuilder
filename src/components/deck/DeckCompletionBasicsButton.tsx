"use client";
/**
 * The button that adds a number of one basic land to the deck, then takes them back (I-76
 * requirement 6.2).
 *
 * Deck building (ui). The add writes one new row through the deck's own route, beside any row of the
 * same basic the deck holds, and the undo removes that row, whatever number it holds by then. One
 * button does both in turn and is never `disabled`, so keyboard focus stays on it.
 *
 * @module deck/DeckCompletionBasicsButton
 */
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { addCard, removeCard } from "@/lib/db/deck-api";
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { BasicLandCount } from "@/lib/deck/basic-land-split";
import { useDeckStore } from "@/lib/deck/store";
import { makeDeckCard } from "@/lib/deck/store-card-faces";
import { addCardPayload } from "@/lib/deck/store-factories";
import { getCardByName } from "@/lib/scryfall/client";

interface DeckCompletionBasicsButtonProps extends BasicLandCount {
  readonly deckId: string;
}

/** Removes the row; one already removed elsewhere counts as taken back. */
async function takeBack(deckId: string, rowId: string): Promise<void> {
  try {
    await removeCard({ deckId }, rowId);
  } catch (error) {
    const isGone = error instanceof DeckApiError && error.status === 404;
    if (!isGone) throw error;
  }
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
    mutationFn: (rowId: string) => takeBack(deckId, rowId),
    onSuccess: () => {
      add.reset();
      reloadDeck(deckId);
    },
  });
  const addedRow = add.data?.id;
  const isWriting = add.isPending || undo.isPending;
  const toggle = () => {
    if (isWriting) return;
    if (addedRow !== undefined) return undo.mutate(addedRow);
    undo.reset();
    add.mutate();
  };

  return (
    <div className="shrink-0 space-y-1">
      <Button
        variant="secondary"
        aria-disabled={isWriting}
        className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        onClick={toggle}
      >
        {t(addedRow === undefined ? "add" : "undo", { basics })}
      </Button>
      <output className="block">
        {addedRow !== undefined && t("added", { basics })}
        {undo.isSuccess && t("undone", { basics })}
      </output>
      {add.isError && <p role="alert">{t("addFailed", { basics })}</p>}
      {undo.isError && <p role="alert">{t("undoFailed", { basics })}</p>}
    </div>
  );
}
