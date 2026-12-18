"use client";
/**
 * The completion page's land line: the slots kept for lands, with Karsten's land count for the
 * completed deck beside them (I-76 requirement 6.2).
 *
 * Deck building (ui). It words the answer and computes nothing: the figure is the Mana base check's
 * formula on the projected deck (`proposeCompletion`). It is information only; the player still
 * picks any land count.
 *
 * @module deck/DeckCompletionLandSlots
 */
import { useFormatter, useTranslations } from "next-intl";
import type { CompletionAnswer } from "@/lib/deck/completion-answer";
import { LANDS_FORMAT } from "@/lib/deck/mana-base-tables";

/**
 * The slots kept for lands and, when the formula has an answer, Karsten's count beside them.
 *
 * @param props.answer - the completion answer; nothing renders when no slot is kept for lands
 */
export function DeckCompletionLandSlots({
  answer: { landSlots, landFormula },
}: {
  readonly answer: Pick<CompletionAnswer, "landSlots" | "landFormula">;
}) {
  const t = useTranslations("deck.completion");
  const format = useFormatter();
  if (landSlots === 0) return null;
  const formula =
    landFormula?.kind === "known"
      ? ` ${t("landFormula", { lands: format.number(landFormula.lands, LANDS_FORMAT) })}`
      : "";
  return (
    <p>
      {t("lands", { count: landSlots })}
      {formula}
    </p>
  );
}
