"use client";
/**
 * What the proposal leaves open: the slots kept for lands with their basics, the slots without a
 * card, and the jobs still short (I-76 slice 8).
 *
 * Deck building (ui). It words the answer and computes nothing.
 *
 * @module deck/DeckCompletionOpenSlots
 */
import { useTranslations } from "next-intl";
import type { CompletionProgress } from "@/hooks/useCompletionWrites";
import type { CompletionAnswer } from "@/lib/deck/completion-answer";
import type { CompletionReview } from "@/lib/deck/completion-review";
import { DeckCompletionBasics } from "./DeckCompletionBasics";
import { DeckCompletionLandSlots } from "./DeckCompletionLandSlots";

interface OpenSlotsProps {
  /** A deck of the signed-in player. */
  readonly deckId: string;
  readonly answer: Pick<CompletionAnswer, "openSlots" | "landSlots">;
  /** The proposal with the player's swaps and skips. */
  readonly review: CompletionReview;
  readonly progress: CompletionProgress;
}

/** The slots the proposal leaves, then the jobs still short. */
export function DeckCompletionOpenSlots({
  deckId,
  answer: { openSlots, landSlots },
  review: { landFormula, slotsLeft, shortfalls },
  progress,
}: OpenSlotsProps) {
  const t = useTranslations("deck.completion");
  if (openSlots === 0) return null;
  return (
    <div className="space-y-3 text-sm">
      <DeckCompletionLandSlots answer={{ landSlots, landFormula }} />
      {landSlots > 0 && (
        <DeckCompletionBasics
          deckId={deckId}
          basicLands={progress.basicLands}
          progress={progress}
        />
      )}
      {slotsLeft > 0 && <p>{t("left", { count: slotsLeft })}</p>}
      {shortfalls.length > 0 && (
        <section aria-labelledby="still-short" className="space-y-1">
          <h2 id="still-short" className="font-semibold">
            {t("shortTitle")}
          </h2>
          <ul className="space-y-1 text-[var(--text-secondary)]">
            {shortfalls.map(({ role, missing, because }) => (
              <li key={role}>
                {t(`short.${because}`, {
                  role: t(`roles.${role}`),
                  count: missing,
                })}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
