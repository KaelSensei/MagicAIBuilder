"use client";
/**
 * Lazy entry to the deck's totals in dollars and in euros (I-96, I-71 slice 7).
 *
 * Deck building (ui). The Deck Price panel renders this closed section; its
 * code and the read of the deck's printings wait for the player to open it, so
 * the builder's first load (`perf-budgets.json`) and Scryfall are spared.
 *
 * @module deck/ScryfallTotalsSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDisclosure } from "@/components/ui/OnDemandDisclosure";
import { onDemandPart } from "@/lib/async/on-demand-part";

const scryfallTotalsPanelCode = onDemandPart("ScryfallTotalsPanel", () =>
  import("./ScryfallTotalsPanel").then((module) => module.ScryfallTotalsPanel)
);

/** The section, closed at first. */
export function ScryfallTotalsSlot() {
  const t = useTranslations("deck.scryfallTotals");
  return (
    <OnDemandDisclosure
      title={t("title")}
      heading="h4"
      loading={t("loading")}
      code={scryfallTotalsPanelCode}
    >
      {(Panel) => <Panel />}
    </OnDemandDisclosure>
  );
}
