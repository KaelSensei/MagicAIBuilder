"use client";
/**
 * The other owned cards a slot of the completion page may take, each with its reason and a button
 * that swaps it in (I-76 requirement 7.1).
 *
 * Deck building (ui). On demand: a native `<details>`, closed at first. A swap changes the proposal
 * on screen and writes nothing.
 *
 * @module deck/DeckCompletionAlternatives
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { ReviewedSlot } from "@/lib/deck/completion-review";
import { DeckCompletionReasons } from "./DeckCompletionReasons";

interface DeckCompletionAlternativesProps {
  readonly slot: ReviewedSlot;
  /** True while a card is being written: the proposal must not move under that write. */
  readonly isBusy: boolean;
  /** @param cardId - the printing to put in the slot */
  readonly onSwap: (cardId: string) => void;
}

/** The closed list; nothing when no other card fits the slot. */
export function DeckCompletionAlternatives({
  slot: { card: held, alternatives },
  isBusy,
  onSwap,
}: DeckCompletionAlternativesProps) {
  const t = useTranslations("deck.completion");
  if (alternatives.length === 0) return null;
  return (
    <details>
      <summary className="cursor-pointer py-2 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:py-3">
        {t("alternatives", { count: alternatives.length })}
      </summary>
      <ul
        aria-label={t("alternativesTo", { name: held.name })}
        className="divide-y divide-[var(--line)] border-t border-[var(--line)]"
      >
        {alternatives.map((card) => (
          <li
            key={card.scryfallId}
            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="min-w-0">
              <p className="font-semibold">{card.name}</p>
              <DeckCompletionReasons card={card} />
            </div>
            <Button
              variant="secondary"
              aria-disabled={isBusy}
              className="shrink-0 self-start aria-disabled:cursor-not-allowed aria-disabled:opacity-50 [@media(pointer:coarse)]:min-h-11"
              onClick={() => onSwap(card.scryfallId)}
            >
              {t("swapIn", { name: card.name })}
            </Button>
          </li>
        ))}
      </ul>
    </details>
  );
}
