"use client";
/**
 * The deck's total in dollars and in euros, as Scryfall gives them (I-96).
 *
 * Deck building (ui), loaded on demand by `ScryfallTotalsSlot`. Two labelled
 * amounts of the same read; the copies Scryfall has no amount for are counted
 * under the total they are missing from, and a currency without any amount says
 * so rather than showing a zero. The panel says when it read them, and why the
 * amounts may differ from the stored total above it.
 *
 * @module deck/ScryfallTotalsPanel
 */
import type { ComponentProps } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useScryfallTotals } from "@/hooks/useScryfallTotals";
import { CurrencyTotal } from "./PriceTotals";

/** The totals once read; announced politely, as the player waits for them. */
export function ScryfallTotalsPanel() {
  return (
    <div
      aria-live="polite"
      className="mt-2 space-y-2 text-xs text-[var(--text-secondary)]"
    >
      <Totals />
    </div>
  );
}

function Totals() {
  const t = useTranslations("deck.scryfallTotals");
  const format = useFormatter();
  const state = useScryfallTotals();

  if (state.status === "loading") return <p>{t("loading")}</p>;
  if (state.status === "failed") {
    return (
      <>
        <p role="alert">{t("failed")}</p>
        <Button type="button" variant="secondary" onClick={state.retry}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {t("retry")}
        </Button>
      </>
    );
  }
  const date = format.dateTime(state.readAt, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <>
      <dl className="space-y-1">
        <Total currency="USD" label={t("usd")} total={state.totals.usd} />
        <Total currency="EUR" label={t("eur")} total={state.totals.eur} />
      </dl>
      <p>{t("source", { date })}</p>
      <p>{t("stored")}</p>
    </>
  );
}

interface TotalProps extends Pick<
  ComponentProps<typeof CurrencyTotal>,
  "currency" | "total"
> {
  readonly label: string;
}

/** One currency: its label, its amount, and the copies the amount leaves out. */
function Total({ currency, label, total }: TotalProps) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0">{label}</dt>
      <dd className="text-right">
        <CurrencyTotal
          currency={currency}
          total={total}
          messages="deck.scryfallTotals"
          amountClassName="text-sm font-semibold text-[var(--text-primary)]"
        />
      </dd>
    </div>
  );
}
