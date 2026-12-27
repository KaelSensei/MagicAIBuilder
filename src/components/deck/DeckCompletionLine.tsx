"use client";
/**
 * One slot of the completion page: its card with the jobs it does, the button that adds it to the
 * deck, the one that skips it, and the cards the slot could take instead (I-76 requirement 7.1).
 *
 * Deck building (ui). The add goes through the deck's own route, which checks the card again and
 * applies the copy limit. A swap and a skip only change the proposal on screen, and both end once
 * the card is in the deck. Not responsible for the rest of the proposal.
 *
 * @module deck/DeckCompletionLine
 */
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { Button } from "@/components/ui/Button";
import {
  useCompletionWriteTurn,
  type CompletionWrite,
} from "@/hooks/useCompletionWrites";
import { addCard } from "@/lib/db/deck-api";
import { isMisfitRefusal } from "@/lib/db/deck-api-answer";
import type { ReviewedSlot, SlotChoice } from "@/lib/deck/completion-review";
import { makeDeckCard } from "@/lib/deck/store-card-faces";
import { addCardPayload } from "@/lib/deck/store-factories";
import { useDeckStore } from "@/lib/deck/store";
import { getCardById } from "@/lib/scryfall/client";
import { DeckCompletionAlternatives } from "./DeckCompletionAlternatives";
import { DeckCompletionReasons } from "./DeckCompletionReasons";

interface DeckCompletionLineProps {
  readonly deckId: string;
  readonly slot: ReviewedSlot;
  /** True once the card is in the deck, by this button or with the whole proposal. */
  readonly isAdded: boolean;
  readonly onAdded: (write: CompletionWrite) => void;
  /** The player swapped, skipped or put back the slot's card. */
  readonly onChoose: (choice: SlotChoice) => void;
}

const TOUCH_HEIGHT = "[@media(pointer:coarse)]:min-h-11";
/** Not `disabled`, which would drop the keyboard focus. */
const ARIA_DISABLED =
  "aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

/** The add of one card, and what it tells the page. */
function useAddCard({
  deckId,
  slot: { card },
  onAdded,
}: Pick<DeckCompletionLineProps, "deckId" | "slot" | "onAdded">) {
  const reloadDeck = useDeckStore((state) => state.reloadDeckOnNextOpen);
  const { mutationKey, isBusy, whenIdle } = useCompletionWriteTurn(deckId);
  const add = useMutation({
    mutationKey,
    mutationFn: async () => {
      const found = await getCardById(card.scryfallId);
      return addCard(
        { deckId, fromCompletion: true },
        // A printing the player owns, which their rule never replaces (I-57 2.1).
        addCardPayload({ ...makeDeckCard(found), printingSource: "owned" })
      );
    },
    onSuccess: ({ version }) => {
      onAdded({ items: [card.scryfallId], version });
      // The builder may hold this deck without the card just written.
      reloadDeck(deckId);
    },
  });
  return { add, isBusy, whenIdle };
}

/** The card, its reasons and its buttons. */
export function DeckCompletionLine({
  deckId,
  slot,
  isAdded,
  onAdded,
  onChoose,
}: DeckCompletionLineProps) {
  const t = useTranslations("deck.completion");
  const title = useRef<HTMLParagraphElement>(null);
  const { add, isBusy, whenIdle } = useAddCard({ deckId, slot, onAdded });
  const { card, isSkipped, canPutBack } = slot;
  const { name } = card;
  /** A failed add was about the card that leaves. */
  const choose = (choice: SlotChoice) => {
    add.reset();
    onChoose(choice);
  };
  const swap = (cardId: string) =>
    whenIdle(() => {
      choose({ cardId, isSkipped: false });
      // The pressed button leaves the list with its card.
      title.current?.focus();
    });
  const toggleSkip = () => {
    if (canPutBack) choose({ cardId: card.scryfallId, isSkipped: !isSkipped });
  };

  return (
    <li className="space-y-2 rounded-[var(--lumen-radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm [overflow-wrap:anywhere]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p ref={title} tabIndex={-1} className="font-semibold">
            {name}
          </p>
          <DeckCompletionReasons card={card} />
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isAdded && (
            // With the whole proposal, that button speaks for every card.
            <output
              className="block"
              aria-live={add.isIdle ? "off" : undefined}
            >
              {t("added", { name })}
            </output>
          )}
          {!isAdded && !isSkipped && (
            <Button
              variant="secondary"
              className={TOUCH_HEIGHT}
              disabled={isBusy}
              onClick={() => whenIdle(add.mutate)}
            >
              {t("add", { name })}
            </Button>
          )}
          {!isAdded && (
            <Button
              key="skip"
              variant="ghost"
              aria-disabled={isBusy || !canPutBack}
              className={`${TOUCH_HEIGHT} ${ARIA_DISABLED}`}
              onClick={() => whenIdle(toggleSkip)}
            >
              {t(isSkipped ? "putBack" : "skip", { name })}
            </Button>
          )}
        </div>
      </div>
      <SlotNews slot={slot} />
      {add.isError && !isAdded && (
        <p role="alert">
          {t(isMisfitRefusal(add.error) ? "notAllowed" : "addFailed", { name })}
        </p>
      )}
      {!isAdded && (
        <DeckCompletionAlternatives slot={slot} isBusy={isBusy} onSwap={swap} />
      )}
    </li>
  );
}

/** What the player made of the slot, said as it changes. */
function SlotNews({
  slot: { id, firstPick, card, isSkipped, canPutBack },
}: Pick<DeckCompletionLineProps, "slot">) {
  const t = useTranslations("deck.completion");
  return (
    <output className="block space-y-1 text-[var(--text-secondary)] empty:hidden">
      {isSkipped && <span className="block">{t("skipped")}</span>}
      {!canPutBack && (
        <span className="block">{t("noPlace", { name: card.name })}</span>
      )}
      {!isSkipped && card.scryfallId !== id && (
        <span className="block">{t("insteadOf", { name: firstPick })}</span>
      )}
    </output>
  );
}
