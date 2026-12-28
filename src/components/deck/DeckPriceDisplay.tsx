"use client";
// Displays the total deck price with a missing-price warning
import { useLocale, useTranslations } from "next-intl";
import { DollarSign } from "lucide-react";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import { useDeckPrice } from "@/hooks/useDeckPrice";
import { formatUsdPrice } from "@/i18n/number-format";
import { DeckPrintingRuleSlot } from "./DeckPrintingRuleSlot";
import { FigureTitle } from "@/components/help/FigureTitle";
import { PrintingRuleDialogSlot } from "./PrintingRuleDialogSlot";
import { ScryfallTotalsSlot } from "./ScryfallTotalsSlot";

interface DeckPriceDisplayProps {
  readonly className?: string;
}

/**
 * Shows the total USD value of the active deck computed by `useDeckPrice`,
 * then, when the deck holds basic lands, the total without them (I-32): the
 * price of what a player who owns a box of basics would really buy.
 * Says the price is unknown, rather than $0.00, when no played card has a
 * known price (I-01). A closed section under it reads Scryfall's dollar and
 * euro totals on demand (I-96), then come the printing rule the deck
 * follows and the button that applies it, which changes these prices (I-57). Renders nothing when the deck has no cards yet.
 */
export function DeckPriceDisplay({ className }: DeckPriceDisplayProps) {
  const t = useTranslations("deck");
  const locale = useLocale();
  const { totalPrice, missingPriceCount, hasCards, totalWithoutBasics } =
    useDeckPrice();

  if (!hasCards) return null;

  return (
    <div
      className={cn(
        "rounded-lg bg-[var(--surface)] border border-[var(--line)] p-4",
        className
      )}
    >
      <FigureTitle
        className="mb-2"
        stat="deck-price"
        title={t("stats.deckPrice")}
      />

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <DollarSign className="w-3.5 h-3.5 text-[var(--tone-success)]" />
          <span className="text-xs text-[var(--text-secondary)]">
            {t("stats.totalValue")}
          </span>
        </div>
        {totalPrice === null ? (
          <span className="text-sm font-medium text-[var(--text-secondary)]">
            {t("stats.priceUnknown")}
          </span>
        ) : (
          <span className="text-sm font-semibold text-[var(--tone-success)]">
            {formatUsdPrice(locale, totalPrice)}
          </span>
        )}
      </div>

      {totalWithoutBasics !== null && (
        <div className="flex items-center justify-between mt-1">
          <div className="pl-5">
            <span className="text-xs text-[var(--text-secondary)]">
              {t("stats.withoutBasicLands")}
            </span>
          </div>
          <span className="text-xs font-medium text-[var(--text-primary)]">
            {formatUsdPrice(locale, totalWithoutBasics)}
          </span>
        </div>
      )}

      {missingPriceCount > 0 && (
        <div className="flex items-center gap-1.5 mt-2">
          <StatusIcon status="warn" className="h-3 w-3" />
          <span className="text-[0.6875rem] text-[var(--text-secondary)]">
            {t("stats.missingPrices", { count: missingPriceCount })}
          </span>
        </div>
      )}

      <div className="mt-3 space-y-3 border-t border-[var(--line)] pt-3">
        <ScryfallTotalsSlot />
        <DeckPrintingRuleSlot />
        <PrintingRuleDialogSlot />
      </div>
    </div>
  );
}
