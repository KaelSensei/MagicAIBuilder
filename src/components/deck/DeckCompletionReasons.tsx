"use client";
/**
 * Why a card is proposed for a slot: each job it does, the count it moves and the card's own text
 * (I-76 requirement 7.5).
 *
 * Deck building (ui). It words the reasons given and computes none.
 *
 * @module deck/DeckCompletionReasons
 */
import { useTranslations } from "next-intl";
import type { ReviewedCard } from "@/lib/deck/completion-review";

/** The card's type and mana value, then one line per job. */
export function DeckCompletionReasons({
  card: { typeLine, manaValue, availability, fills },
}: {
  readonly card: ReviewedCard;
}) {
  const t = useTranslations("deck.completion");
  return (
    <>
      <p className="text-[var(--text-secondary)]">
        {typeLine} · {t("manaValue", { value: manaValue })}
      </p>
      {availability === "considering" && <p>{t("considering")}</p>}
      {fills.map(({ role, line, from, min, max }) => (
        <div key={role} className="mt-1">
          <p>
            {t("fills", {
              role: t(`roles.${role}`),
              from,
              to: from + 1,
              target:
                max === null ? t("atLeast", { min }) : t("range", { min, max }),
            })}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">{line}</p>
        </div>
      ))}
    </>
  );
}
