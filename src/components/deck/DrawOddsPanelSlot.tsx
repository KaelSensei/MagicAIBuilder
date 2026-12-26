"use client";
/**
 * Lazy entry to the Stats panel's draw odds (I-97, I-71 slice 7).
 *
 * Deck analysis (ui). The builder renders this slot instead of
 * `DrawOddsPanel`: the odds sit near the end of the Stats panel, so their
 * fields, their formula and the opening hand's table stay out of the builder's
 * first load (`perf-budgets.json`).
 *
 * @module deck/DrawOddsPanelSlot
 */
import { useTranslations } from "next-intl";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { DrawOddsPanelProps } from "./DrawOddsPanel";
import { OnDemandPanel } from "./OnDemandPanel";

/** The panel's code, in a chunk of its own. */
export const drawOddsPanelCode = onDemandPart("DrawOddsPanel", () =>
  import("./DrawOddsPanel").then((module) => module.DrawOddsPanel)
);

/** The panel once its code is here; its card and title until then. */
export function DrawOddsPanelSlot(panel: DrawOddsPanelProps) {
  const t = useTranslations("deck.drawOdds");
  return (
    <OnDemandPanel
      code={drawOddsPanelCode}
      view={panel}
      standIn={{
        title: t("title"),
        heading: "h3",
        frameClass: "p-4",
        titleClass: "mb-2 text-xs text-[var(--text-secondary)]",
        heightClass: "min-h-[400px]",
      }}
    />
  );
}
