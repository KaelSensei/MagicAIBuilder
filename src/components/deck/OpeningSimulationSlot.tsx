"use client";
/**
 * The Stats panel's simulated opening hands (I-21 slices 2 to 5): a disclosure button, closed at
 * first, and the lazy entry to what it opens.
 *
 * Deck analysis (ui). The builder page renders this slot under Draw odds; the panel, the simulation
 * and its texts' logic arrive in a chunk of their own on the first opening, so the builder's first
 * load holds the button only (`perf-budgets.json`, I-71 slice 7). Closing it unmounts the panel,
 * which stops a run under way.
 *
 * @module deck/OpeningSimulationSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDisclosure } from "@/components/ui/OnDemandDisclosure";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type {
  OpeningSimulationPanel,
  OpeningSimulationPanelProps,
} from "./OpeningSimulationPanel";

/** The panel's code, in a chunk of its own. */
export const openingSimulationPanelCode = onDemandPart(
  "OpeningSimulationPanel",
  () =>
    import("./OpeningSimulationPanel").then(
      (module) => module.OpeningSimulationPanel
    )
);

interface OpeningSimulationSlotProps extends OpeningSimulationPanelProps {
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof OpeningSimulationPanel>;
}

/** The section, closed at first; the panel loads when the player opens it. */
export function OpeningSimulationSlot({
  deck,
  code = openingSimulationPanelCode,
}: OpeningSimulationSlotProps) {
  const t = useTranslations("deck.openingSimulation");
  return (
    <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4">
      <OnDemandDisclosure
        title={t("title")}
        heading="h3"
        loading={t("loading")}
        code={code}
      >
        {(Panel) => <Panel deck={deck} />}
      </OnDemandDisclosure>
    </section>
  );
}
