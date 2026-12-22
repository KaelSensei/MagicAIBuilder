"use client";
/**
 * The cards the server's legality verdict names (I-42 slice 2, requirement 2.3): a count that
 * opens the list, and on each card everything held against it, so that no other list names it.
 *
 * Deck building (ui), inside `DeckLegalityPanel`.
 *
 * @module deck/IllegalCards
 */
import { useId, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { AlertTriangle, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { FORMAT_CONFIG } from "@/lib/deck/formats";
import type { CheckedDeckLegality } from "@/lib/deck/legality";
import type { ReportedCard } from "@/lib/deck/legality-report";
import { LEGALITY_ROW } from "./legality-row";
import { LegalitySourceLine } from "./LegalitySourceLine";

/** The illegal cards: a count that opens the list. */
export function IllegalCards({
  verdict,
  cards,
  isRechecking,
}: {
  readonly verdict: CheckedDeckLegality;
  /** The cards it names, each once (`reportDeckProblems`). */
  readonly cards: readonly ReportedCard[];
  /** Whether a change made since the verdict is still being checked. */
  readonly isRechecking: boolean;
}) {
  const t = useTranslations("deck.cardLegality");
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();
  const format = FORMAT_CONFIG[verdict.format].label;
  const unverified = cards.filter(
    (card) => card.violation.reason === "unverified"
  ).length;
  const illegal = cards.length - unverified;
  const summary = [
    illegal > 0 && t("illegal", { count: illegal, format }),
    unverified > 0 && t("unverified", { count: unverified }),
  ].filter((part) => part !== false);
  const Chevron = isOpen ? ChevronDown : ChevronRight;

  return (
    <div className={illegal > 0 ? "bg-red-500/10" : "bg-amber-500/10"}>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls={listId}
        className={LEGALITY_ROW}
      >
        <AlertTriangle
          aria-hidden="true"
          className={cn(
            "h-4 w-4 shrink-0",
            illegal > 0 ? "text-red-400" : "text-amber-400"
          )}
        />
        <span className="min-w-0 flex-1 font-medium text-[var(--text-primary)]">
          {summary.join(", ")}
        </span>
        <Chevron
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
        />
      </button>
      <div
        id={listId}
        hidden={!isOpen}
        className="space-y-2 border-t border-[var(--line)] px-3 pt-2.5 pb-3 text-xs"
      >
        <ul className="space-y-1.5">
          {cards.map((card) => (
            <IllegalCard
              key={card.violation.name}
              card={card}
              format={format}
            />
          ))}
        </ul>
        {isRechecking ? (
          <p className="text-[var(--text-secondary)]">{t("rechecking")}</p>
        ) : (
          <LegalitySourceLine verdict={verdict} />
        )}
      </div>
    </div>
  );
}

/** One card and everything held against it, so that no other list names it again. */
function IllegalCard({
  card,
  format,
}: {
  readonly card: ReportedCard;
  readonly format: string;
}) {
  const t = useTranslations("deck.cardLegality");
  const tRules = useTranslations("commanderRules");
  const reason = useReasonText(card, format);
  return (
    <li>
      <span className="block font-medium text-[var(--text-primary)]">
        {card.violation.name}
      </span>
      <span className="block text-[var(--text-secondary)]">{reason}</span>
      {card.outsideIdentity && (
        <span className="block text-[var(--text-secondary)]">
          {t("outsideIdentity")}
        </span>
      )}
      {card.brokenRules.map((rule) => (
        <span key={rule} className="block text-[var(--text-secondary)]">
          {tRules(`reasons.${rule}`)}
        </span>
      ))}
    </li>
  );
}

/** The verdict on one card, in words. A preview card names its release day (I-73 3.4). */
function useReasonText({ violation }: ReportedCard, format: string): string {
  const t = useTranslations("deck.cardLegality.reasons");
  const formatter = useFormatter();
  if (violation.reason !== "preview") return t(violation.reason, { format });
  return t("preview", {
    format,
    date: formatter.dateTime(new Date(violation.releasesOn), {
      dateStyle: "medium",
      timeZone: "UTC",
    }),
  });
}
