"use client";
/**
 * The cards of an AI build that cost more than the player's limit per card, or have no known price
 * (I-57 slice 7): under the wizard's finished deck.
 *
 * Deck building (ui). The live region is always in the page, as `AddedPrintingsNote`'s is, so a
 * screen reader hears the note when it arrives. Not responsible for the check
 * (`lib/ai/card-budget.ts`).
 *
 * @module components/deck/CardBudgetNote
 */
import { useFormatter, useTranslations } from "next-intl";
import type { CardBudgetCheck } from "@/lib/ai/card-budget";

/** Says nothing without a check: no limit, or every card within it. */
export function CardBudgetNote({
  check,
}: {
  readonly check: CardBudgetCheck | null;
}) {
  const t = useTranslations("deck.cardBudget");
  const format = useFormatter();
  const dollars = (amount: number) =>
    format.number(amount, { style: "currency", currency: "USD" });
  return (
    <div aria-live="polite" className="text-sm empty:sr-only">
      {check && (
        <div className="mt-3 text-[var(--text-secondary)]">
          <p className="font-medium text-[var(--text-primary)]">
            {t("title", { limit: dollars(check.maxPerCard) })}
          </p>
          <ul className="max-h-32 list-inside list-disc overflow-y-auto break-words">
            {check.over.length > 0 && (
              <li>
                {t("over", {
                  count: check.over.length,
                  cards: check.over
                    .map(({ name, price }) =>
                      t("card", { name, price: dollars(price) })
                    )
                    .join(", "),
                })}
              </li>
            )}
            {check.unpriced.length > 0 && (
              <li>
                {t("unpriced", {
                  count: check.unpriced.length,
                  names: check.unpriced.join(", "),
                })}
              </li>
            )}
          </ul>
          <p>{t("next")}</p>
        </div>
      )}
    </div>
  );
}
