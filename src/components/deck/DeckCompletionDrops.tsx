"use client";
/**
 * The completion page's owned cards that a bracket rule, a two-card combo or the companion kept out,
 * each with the rule (I-76 requirement 4.6).
 *
 * Deck building (ui). On demand: a native `<details>`, closed at first. It words the answer and
 * decides nothing (`dropsOf`). It gives no advice and no button: the player can still add any card
 * in the editor.
 *
 * @module deck/DeckCompletionDrops
 */
import { useTranslations } from "next-intl";
import type { CompletionAnswer } from "@/lib/deck/completion-answer";
import type { CompletionDrop } from "@/lib/deck/completion-drops";

interface DeckCompletionDropsProps {
  readonly answer: Pick<CompletionAnswer, "bracket" | "drops">;
}

/**
 * The closed list of the cards a rule kept out, then how many more there are; nothing when there is
 * none.
 *
 * @param props.answer - the completion answer: its drops and the bracket they are read against
 */
export function DeckCompletionDrops({
  answer: {
    bracket,
    drops: { shown, total },
  },
}: DeckCompletionDropsProps) {
  const t = useTranslations("deck.completion.drops");
  if (total === 0) return null;
  const rest = total - shown.length;

  const sentenceOf = ({ name, reason }: CompletionDrop): string => {
    switch (reason.rule) {
      case "gameChangerLimit":
      case "permanentFastManaLimit":
        return t(reason.rule, { name, limit: reason.limit, bracket });
      case "extraTurns":
      case "massLandDenial":
        return t(reason.rule, { name, bracket });
      case "twoCardCombo":
        return t("twoCardCombo", { name, partner: reason.with, bracket });
      case "companion":
        return t("companion", { name });
      default: {
        const unknown: never = reason;
        return unknown;
      }
    }
  };

  return (
    <details className="text-sm">
      <summary className="cursor-pointer">
        {t("title", { count: total })}
      </summary>
      <ul className="mt-1 ml-4 list-disc space-y-1 text-[var(--text-secondary)]">
        {shown.map((drop) => (
          <li key={drop.scryfallId}>{sentenceOf(drop)}</li>
        ))}
        {rest > 0 && <li>{t("more", { count: rest })}</li>}
      </ul>
    </details>
  );
}
