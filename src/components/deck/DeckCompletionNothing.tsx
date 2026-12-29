"use client";
/**
 * Why a proposal holds no card, and what the player can do about it (I-76 slice 8).
 *
 * Deck building (ui).
 *
 * @module deck/DeckCompletionNothing
 */
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/help/EmptyState";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import type { CompletionAnswer } from "@/lib/deck/completion-answer";
import { countDeckCards } from "@/lib/deck/deck-size";

/** For an answer without a line; the deck may be full. */
export function DeckCompletionNothing({
  answer,
}: {
  readonly answer: CompletionAnswer;
}) {
  const t = useTranslations("deck.completion");
  if (answer.openSlots === 0) {
    return <p>{t("full", { count: countDeckCards(answer.deck) })}</p>;
  }
  if (answer.drops.total > 0) return <p>{t("allKeptOut")}</p>;
  if (answer.ownedCards > 0) return <p>{t("none")}</p>;
  return (
    <EmptyState
      action={
        <ButtonLink href="/collection" className={TOUCH_MIN_HEIGHT}>
          {t("openCollection")}
        </ButtonLink>
      }
      help="cards-you-own"
    >
      {t("emptyCollection")}
    </EmptyState>
  );
}
