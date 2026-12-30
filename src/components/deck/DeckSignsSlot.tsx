"use client";
/**
 * Lazy entry to "What the marks and icons mean" (I-64 requirement 4.5).
 *
 * Deck building (ui). The editor renders this closed section under the cards,
 * where it moves nothing; what it opens is a chunk of its own, so the builder's
 * first load holds the title only (`perf-budgets.json`).
 *
 * @module deck/DeckSignsSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDisclosure } from "@/components/ui/OnDemandDisclosure";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { DeckFormat } from "@/lib/deck/formats";

const deckSignsCode = onDemandPart("DeckSigns", () =>
  import("./DeckSigns").then((module) => module.DeckSigns)
);

/** The section, closed at first. */
export function DeckSignsSlot({ format }: { readonly format: DeckFormat }) {
  const t = useTranslations("builder.signs");
  return (
    <div className="mt-4">
      <OnDemandDisclosure
        title={t("title")}
        heading="h2"
        loading={t("loading")}
        code={deckSignsCode}
      >
        {(DeckSigns) => <DeckSigns format={format} title={t("title")} />}
      </OnDemandDisclosure>
    </div>
  );
}
