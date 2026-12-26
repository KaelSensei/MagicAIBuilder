"use client";
/**
 * The place of the card panel beside the deck's cards, and the lazy entry to
 * what it holds (I-37 requirement 6.1, I-71 slice 7).
 *
 * Deck building (ui). The panel is there from 1024 px up while the player keeps
 * it open. Its code loads the first time it opens, so it stays out of the
 * builder's first load (`perf-budgets.json`); its place has its final width
 * from the start, so the deck is resized once. The slot alone listens to the
 * player's choice: the deck is not drawn again when the panel opens.
 *
 * @module deck/CardPanelSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandView } from "@/components/deck/OnDemandView";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import { useIsCardPanelShown } from "@/lib/ui/builder-panels-preferences";
import type { CardPanel, CardPanelProps } from "./CardPanel";

/** The panel's code, in a chunk of its own. */
export const cardPanelCode = onDemandPart("CardPanel", () =>
  import("./CardPanel").then((module) => module.CardPanel)
);

interface CardPanelSlotProps extends CardPanelProps {
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof CardPanel>;
}

/** The panel while it is open; nothing otherwise. */
export function CardPanelSlot({
  code = cardPanelCode,
  ...panel
}: CardPanelSlotProps) {
  const t = useTranslations("builder.cardPanel");
  if (!useIsCardPanelShown()) return null;
  return (
    // `data-card-panel` makes room for it (`STATS_BESIDE_CARD_PANEL_CLASS`).
    <section
      aria-label={t("name")}
      data-card-panel=""
      className="w-65 shrink-0 overflow-y-auto border-l border-[var(--line)] p-4"
    >
      <OnDemandView code={code} view={panel} />
    </section>
  );
}
