"use client";
// Displays the deck's saved total in dollars and in euros
import type { ComponentProps } from "react";
import { useLocale, useTranslations } from "next-intl";
import { DollarSign } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { useDeckPrice } from "@/hooks/useDeckPrice";
import { formatUsdPrice } from "@/i18n/number-format";
import { CurrencyTotal } from "./PriceTotals";
import { DeckPrintingRuleSlot } from "./DeckPrintingRuleSlot";
import { FigureTitle } from "@/components/help/FigureTitle";
import { PrintingRuleDialogSlot } from "./PrintingRuleDialogSlot";
import { ScryfallTotalsSlot } from "./ScryfallTotalsSlot";

interface DeckPriceDisplayProps {
  readonly className?: string;
}

/**
 * Shows the total of the active deck computed by `useDeckPrice`, in dollars and
 * in euros (I-96), then, when the deck holds basic lands, the dollars without
 * them (I-32): the price of what a player who owns a box of basics would really
 * buy. Under each total, the copies it leaves out; says no amount is saved,
 * rather than 0.00, when no played card has one (I-01). Then where the prices
 * come from and, when euros are missing, why. A closed section under it reads Scryfall's dollar and
 * euro totals on demand (I-96), then come the printing rule the deck
 * follows and the button that applies it, which changes these prices (I-57). Renders nothing when the deck has no cards yet.
 */
export function DeckPriceDisplay({ className }: DeckPriceDisplayProps) {
  const t = useTranslations("deck");
  const locale = useLocale();
  const { hasCards, stored, totalWithoutBasics } = useDeckPrice();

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

      <div className="flex items-start justify-between gap-3">
        <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
          <DollarSign className="w-3.5 h-3.5 text-[var(--tone-success)]" />
          <span className="text-xs text-[var(--text-secondary)]">
            {t("stats.totalValue")}
          </span>
        </div>
        <div className="space-y-1 text-right text-xs text-[var(--text-secondary)]">
          <StoredTotal currency="USD" total={stored.usd} />
          <StoredTotal currency="EUR" total={stored.eur} />
        </div>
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

      <div className="mt-2 space-y-1 text-[0.6875rem] text-[var(--text-secondary)]">
        <p>{t("storedTotals.source")}</p>
        {stored.eur.kind !== "priced" && <p>{t("storedTotals.missingEur")}</p>}
      </div>

      <div className="mt-3 space-y-3 border-t border-[var(--line)] pt-3">
        <ScryfallTotalsSlot />
        <DeckPrintingRuleSlot />
        <PrintingRuleDialogSlot />
      </div>
    </div>
  );
}

function StoredTotal(
  total: Pick<ComponentProps<typeof CurrencyTotal>, "currency" | "total">
) {
  return (
    <div>
      <CurrencyTotal
        {...total}
        messages="deck.storedTotals"
        amountClassName="text-sm font-semibold text-[var(--tone-success)]"
      />
    </div>
  );
}
