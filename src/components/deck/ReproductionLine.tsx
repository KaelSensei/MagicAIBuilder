"use client";

/**
 * The reproducibility line on a copilot result (I-02 slice 5).
 *
 * The words name the provider and the model, and say whether the same brief
 * would produce the same plan. An unstated result says that it does not
 * claim a repeat.
 *
 * @module deck/ReproductionLine
 */
import { useTranslations } from "next-intl";
import type { ReproductionStatement } from "@/lib/ai/reproduction-statement";

/**
 * Renders one reproducibility statement.
 *
 * @param props - the statement
 */
export function ReproductionLine({
  statement,
}: {
  readonly statement: ReproductionStatement;
}) {
  const t = useTranslations("deck.ai");
  if (statement.kind === "unstated") {
    return (
      <p className="text-xs text-center text-[var(--text-secondary)]">
        {t("reproductionUnstated")}
      </p>
    );
  }
  const text =
    statement.sameBrief === "reproducible"
      ? t("reproductionWouldRepeat", {
          provider: statement.provider,
          model: statement.model,
        })
      : t("reproductionWouldNotRepeat", {
          provider: statement.provider,
          model: statement.model,
        });

  return (
    <p className="text-xs text-center text-[var(--text-secondary)]">{text}</p>
  );
}
