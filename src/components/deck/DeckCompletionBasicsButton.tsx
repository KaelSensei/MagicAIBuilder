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
import {
  useCompletionWriteTurn,
  type CompletionProgress,
} from "@/hooks/useCompletionWrites";
import { addCard, removeCard } from "@/lib/db/deck-api";
import { DeckApiError, type VersionedAnswer } from "@/lib/db/deck-api-answer";
import type { BasicLandCount } from "@/lib/deck/basic-land-split";
import { useDeckStore } from "@/lib/deck/store";
import { inPrinting, makeDeckCard } from "@/lib/deck/store-card-faces";
import { addCardPayload } from "@/lib/deck/store-factories";
import { printingsByRule } from "@/lib/printing/ask-printing-rule";
import { getCardByName } from "@/lib/scryfall/client";

interface DeckCompletionBasicsButtonProps extends BasicLandCount {
  readonly deckId: string;
  readonly progress: CompletionProgress;
}

/**
 * Removes the row; one already removed elsewhere counts as taken back, with no version: the deck is
 * then no longer the one this page follows.
 */
async function takeBack(
  deckId: string,
  rowId: string
): Promise<VersionedAnswer> {
  try {
    return await removeCard({ deckId }, rowId);
  } catch (error) {
    const isGone = error instanceof DeckApiError && error.status === 404;
    if (isGone) return {};
    throw error;
  }
}

/** Adds `count` copies of the basic in one write; once they are in, undoes it. */
export function DeckCompletionBasicsButton({
  deckId,
  name,
  count,
  progress,
}: DeckCompletionBasicsButtonProps) {
  const t = useTranslations("deck.completion.basics");
  const reloadDeck = useDeckStore((state) => state.reloadDeckOnNextOpen);
  const basics = t("number", { name, count });
  const { mutationKey, isBusy, whenIdle } = useCompletionWriteTurn(deckId);
  const add = useMutation({
    mutationKey,
    mutationFn: async () => {
      const card = makeDeckCard(await getCardByName(name));
      // A basic land is named, not chosen: it takes its rule's printing (I-57 slice 5).
      const { byName } = await printingsByRule(deckId, [card.name]);
      const columns = byName.get(card.name);
      const row = columns ? inPrinting(card, columns) : card;
      return addCard({ deckId }, addCardPayload({ ...row, quantity: count }));
    },
    onSuccess: ({ version }) => {
      progress.onAdded({ items: [name], version });
      // The builder may hold this deck without the row just written.
      reloadDeck(deckId);
    },
  });
  const undo = useMutation({
    mutationKey,
    mutationFn: (rowId: string) => takeBack(deckId, rowId),
    onSuccess: ({ version }) => {
      progress.onTakenBack({ items: [name], version });
      add.reset();
      reloadDeck(deckId);
    },
  });
  const addedRow = add.data?.id;
  const toggle = () => {
    if (addedRow !== undefined) return undo.mutate(addedRow);
    undo.reset();
    add.mutate();
  };
  // Added with the whole proposal: that button takes it back, with the rest.
  if (addedRow === undefined && progress.isAdded(name)) {
    return <p>{t("added", { basics })}</p>;
  }

  return (
    <div className="shrink-0 space-y-1">
      <Button
        variant="secondary"
        aria-disabled={isBusy}
        className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        onClick={() => whenIdle(toggle)}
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
