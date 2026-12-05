"use client";

/**
 * The reproducibility line on a copilot result (I-02 slice 5).
 *
 * The words name the provider and the model, and say whether the same brief
 * would produce the same plan. A provider's brand and a model's id are shown
 * as sent; the placeholder's provider and model come from the catalogue, in
 * the player's language. An unstated result says that it does not claim a
 * repeat.
 *
 * @module deck/ReproductionLine
 */
import { useTranslations } from "next-intl";
import type { ReproductionStatement } from "@/lib/ai/reproduction-statement";

type DeckAiTranslator = ReturnType<typeof useTranslations<"deck.ai">>;

/**
 * The line's sentence for one statement.
 *
 * @param statement - what the result states about its call
 * @param t - the `deck.ai` messages of the player's locale
 * @returns the sentence the player reads
 */
function reproductionText(
  statement: ReproductionStatement,
  t: DeckAiTranslator
): string {
  switch (statement.kind) {
    case "unstated":
      return t("reproductionUnstated");
    case "placeholder":
      return t("reproductionWouldRepeat", {
        provider: t("reproductionPlaceholderProvider"),
        model: t("reproductionPlaceholderModel"),
      });
    case "stated": {
      const names = { provider: statement.provider, model: statement.model };
      return statement.sameBrief === "reproducible"
        ? t("reproductionWouldRepeat", names)
        : t("reproductionWouldNotRepeat", names);
    }
    default: {
      const unhandled: never = statement;
      return unhandled;
    }
  }
}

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
  return (
    <p className="text-xs text-center text-[var(--text-secondary)]">
      {reproductionText(statement, t)}
    </p>
  );
}
