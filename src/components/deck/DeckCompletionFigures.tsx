"use client";
/**
 * The completion page's figures before and after the proposal: the average mana value, the Game
 * Changers against the limit of the target bracket, and how many of the deck's cards the player owns
 * (I-76 requirement 7.4).
 *
 * Deck building (ui). It words the answer and computes nothing (`completionFiguresOf`,
 * `ownedShareOf`). Each figure carries its own words ("now", "with these cards"), so a screen reader
 * never depends on the arrow, and a deck over the limit is told so in the sentence, never by a colour.
 *
 * @module deck/DeckCompletionFigures
 */
import { useFormatter, useTranslations } from "next-intl";
import { AVERAGE_MANA_VALUE_FORMAT } from "@/lib/deck/average-mana-value";
import type { CompletionReview } from "@/lib/deck/completion-review";
import type { CompletionAnswer } from "@/lib/deck/completion-answer";

interface DeckCompletionFiguresProps
  extends
    Pick<CompletionAnswer, "bracket">,
    Pick<CompletionReview, "figures" | "ownedShare"> {
  /** False when the proposal holds no card, or the player skipped them all. */
  readonly hasCards: boolean;
}

/** Where the completed deck stands against its bracket's limit, as the message selects it. */
type LimitState = "unlimited" | "within" | "over";

function limitStateOf(gameChangers: number, limit: number | null): LimitState {
  if (limit === null) return "unlimited";
  return gameChangers > limit ? "over" : "within";
}

/**
 * The average mana value, the Game Changers and the owned cards, now and with the proposed cards.
 * With no card to propose, each figure is given once.
 */
export function DeckCompletionFigures({
  bracket,
  figures,
  ownedShare,
  hasCards,
}: DeckCompletionFiguresProps) {
  const t = useTranslations("deck.completion");
  const format = useFormatter();
  const { before, after, gameChangerLimit } = figures;
  const average = (value: number) =>
    format.number(value, AVERAGE_MANA_VALUE_FORMAT);
  const proposal = hasCards ? "some" : "none";

  return (
    <div className="space-y-1 text-sm">
      <p>
        {t("averageManaValue", {
          proposal,
          before: average(before.averageManaValue),
          after: average(after.averageManaValue),
        })}
      </p>
      <p>
        {t("gameChangers", {
          proposal,
          before: before.gameChangers,
          after: after.gameChangers,
          bracket,
          state: limitStateOf(after.gameChangers, gameChangerLimit),
          // Not read when the bracket sets no limit: that case has its own words.
          limit: gameChangerLimit ?? 0,
        })}
      </p>
      <p>
        {t("ownedShare", {
          proposal,
          owned: ownedShare.before.owned,
          total: ownedShare.before.total,
          ownedAfter: ownedShare.after.owned,
          totalAfter: ownedShare.after.total,
        })}
      </p>
    </div>
  );
}
