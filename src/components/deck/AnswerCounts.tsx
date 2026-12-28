"use client";
/**
 * The counts beside the suggestions panel's title: the cards that can be added, the cuts, and the
 * suggestions the rules refuse, counted apart (I-02 requirements 2.2 and 2.3).
 *
 * AI copilot (ui), loaded with the suggestions panel.
 *
 * @module components/deck/AnswerCounts
 */
import { useTranslations } from "next-intl";

/** Shows "+4 −2 · 1 refused", without the counts that are 0. */
export function AnswerCounts({
  offered,
  cuts,
  refused,
}: {
  readonly offered: number;
  readonly cuts: number;
  readonly refused: number;
}) {
  const t = useTranslations("deck.ai.legality");
  const change = [offered > 0 && `+${offered}`, cuts > 0 && `−${cuts}`];
  const parts = [
    change.filter(Boolean).join(" "),
    refused > 0 && t("refusedCount", { count: refused }),
  ];
  return (
    <span className="text-xs text-[var(--text-secondary)]">
      {parts.filter(Boolean).join(" · ")}
    </span>
  );
}
