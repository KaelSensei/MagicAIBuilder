"use client";
/**
 * One statement of reasons in words: the ground, the facts, and when and how
 * the decision was taken (DSA Art. 17(3), I-38 requirement 3.2). It says neither
 * who reported nor which moderator decided.
 *
 * Community context (ui), presentational.
 *
 * @module components/community/StatementText
 */
import { useFormatter, useTranslations } from "next-intl";
import type { DecisionStatement } from "@/lib/community/moderation/decision-contract";

/** The statement's lines, for the author of the item. */
export function StatementText({
  statement,
}: {
  readonly statement: DecisionStatement;
}) {
  const t = useTranslations("deck.hiddenContent");
  const format = useFormatter();
  const { ground, facts, origin, action, decidedAt } = statement;
  const date = format.dateTime(new Date(decidedAt), { dateStyle: "long" });
  return (
    <>
      {ground === null ? null : <p>{t(`grounds.${ground}`)}</p>}
      <p className="whitespace-pre-wrap wrap-anywhere">{facts}</p>
      <p className="text-xs text-[var(--text-secondary)]">
        {action === "hide"
          ? t(`decided.${origin}`, { date })
          : t("decided.restored", { date })}
      </p>
    </>
  );
}
