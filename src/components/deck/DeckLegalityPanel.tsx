"use client";
/**
 * The server's legality verdict on the open deck (I-42 slice 2, requirement 2.3): each illegal
 * card with its verdict, the list it was read from and the date of the card data.
 *
 * Deck building (ui), inside `DeckProblems`. The verdict is about the
 * cards' status in the format, not about the deck's size or its colours. A check that did not run
 * says so: it is never shown as a legal deck.
 *
 * Not responsible for: the section around it and its place in the builder (`DeckProblems`), or the
 * maintainer's page and its last change, which wait for the source register (requirement 2.5).
 *
 * @module deck/DeckLegalityPanel
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/utils";
import { FORMAT_CONFIG, type DeckFormat } from "@/lib/deck/formats";
import type { CheckedDeckLegality } from "@/lib/deck/legality";
import type {
  DeckLegalityCheck,
  ReportedCard,
} from "@/lib/deck/legality-report";
import { IllegalCards } from "./IllegalCards";
import { LEGALITY_ROW } from "./legality-row";
import { LegalitySourceLine } from "./LegalitySourceLine";

interface DeckLegalityPanelProps {
  /** Where the check stands. `DeckProblems` renders no panel when there is nothing to ask. */
  readonly check: DeckLegalityCheck;
  /** The cards the verdict names (`reportDeckProblems`). */
  readonly illegalCards: readonly ReportedCard[];
  /** The deck's format, for the words of a check that gave no verdict. */
  readonly format: DeckFormat;
  /** Asks the server again. */
  readonly onRetry: () => void;
}

/** One state of the check: the illegal cards, a legal deck, a check under way or one that did not run. */
export function DeckLegalityPanel({
  check,
  illegalCards,
  format,
  onRetry,
}: DeckLegalityPanelProps) {
  const t = useTranslations("deck.cardLegality");
  if (check.status === "failed") {
    return <CheckNotRun format={format} onRetry={onRetry} />;
  }
  if (check.status === "checked" && check.verdict.kind !== "checked") {
    return <QuietLine>{t("unsupported")}</QuietLine>;
  }
  const verdict = verdictOf(check);
  if (verdict && illegalCards.length > 0) {
    return (
      <IllegalCards
        verdict={verdict}
        cards={illegalCards}
        isRechecking={check.status === "checking"}
      />
    );
  }
  // An answer about the deck before its last change never says the deck on screen is legal.
  if (!verdict || check.status !== "checked") {
    return <QuietLine>{t("checking")}</QuietLine>;
  }
  return <EveryCardLegal verdict={verdict} />;
}

/** The verdict to show: the current one, or the one before the change being checked. */
function verdictOf(check: DeckLegalityCheck): CheckedDeckLegality | null {
  if (check.status === "checking") return check.previous;
  if (check.status !== "checked" || check.verdict.kind !== "checked") {
    return null;
  }
  return check.verdict;
}

function QuietLine({ children }: { readonly children: ReactNode }) {
  return (
    <p className={cn(LEGALITY_ROW, "text-[var(--text-secondary)]")}>
      {children}
    </p>
  );
}

/** "Every card is legal", with the list and the date that say so. */
function EveryCardLegal({
  verdict,
}: {
  readonly verdict: CheckedDeckLegality;
}) {
  const t = useTranslations("deck.cardLegality");
  return (
    <div className={LEGALITY_ROW}>
      <Check
        aria-hidden="true"
        className="h-3.5 w-3.5 shrink-0 text-green-400"
      />
      <div className="flex min-w-0 flex-wrap gap-x-2">
        <p className="text-[var(--text-primary)]">
          {t("allLegal", { format: FORMAT_CONFIG[verdict.format].label })}
        </p>
        <LegalitySourceLine verdict={verdict} />
      </div>
    </div>
  );
}

/** The check that did not run, and Check again. */
function CheckNotRun({
  format,
  onRetry,
}: Pick<DeckLegalityPanelProps, "format" | "onRetry">) {
  const t = useTranslations("deck.cardLegality");
  return (
    <div className={LEGALITY_ROW}>
      <AlertTriangle
        aria-hidden="true"
        className="h-4 w-4 shrink-0 text-amber-400"
      />
      <p role="alert" className="min-w-0 flex-1 text-[var(--text-secondary)]">
        {t("notRun", { format: FORMAT_CONFIG[format].label })}
      </p>
      <Button
        variant="secondary"
        onClick={onRetry}
        className="shrink-0 px-2.5 py-1 text-xs [@media(pointer:coarse)]:min-h-11"
      >
        {t("retry")}
      </Button>
    </div>
  );
}
