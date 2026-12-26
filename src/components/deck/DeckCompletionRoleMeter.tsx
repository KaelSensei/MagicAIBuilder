"use client";
/**
 * The completion page's role meter: each job of the deck before and after the proposal (I-76 7.1).
 *
 * Deck building (ui). It shows the counts of the answer and computes none.
 *
 * @module deck/DeckCompletionRoleMeter
 */
import { useTranslations } from "next-intl";
import type { CompletionAnswer } from "@/lib/deck/completion-answer";

/** Each job's count now and with the proposed cards, against the range aimed at (7.1). */
export function DeckCompletionRoleMeter({
  meter,
}: {
  readonly meter: CompletionAnswer["meter"];
}) {
  const t = useTranslations("deck.completion");
  if (meter.length === 0) return null;
  return (
    <table className="w-full max-w-xl text-sm [&_:is(th,td):not(:last-child)]:pr-3">
      <caption className="text-left font-semibold">{t("meter.title")}</caption>
      <thead>
        <tr className="text-left text-[var(--text-secondary)]">
          <th scope="col">{t("meter.job")}</th>
          <th scope="col">{t("meter.now")}</th>
          <th scope="col">{t("meter.after")}</th>
          <th scope="col">{t("meter.aim")}</th>
        </tr>
      </thead>
      <tbody>
        {meter.map(({ role, before, after, min, max }) => (
          <tr key={role}>
            <th scope="row" className="text-left font-normal">
              {t(`roles.${role}`)}
            </th>
            <td>{before}</td>
            <td>{after}</td>
            <td>
              {max === null ? t("atLeast", { min }) : t("range", { min, max })}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
