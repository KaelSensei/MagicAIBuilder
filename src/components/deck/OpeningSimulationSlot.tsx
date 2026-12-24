"use client";
/**
 * The Stats panel's simulated opening hands (I-21 slices 2 and 3): a disclosure button, closed at
 * first, and the lazy entry to what it opens.
 *
 * Deck analysis (ui). The builder page renders this slot under Draw odds; the panel, the simulation
 * and its texts' logic arrive in a chunk of their own on the first opening, so the builder's first
 * load holds the button only (`perf-budgets.json`, I-71 slice 7). Closing it unmounts the panel,
 * which stops a run under way.
 *
 * @module deck/OpeningSimulationSlot
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp } from "lucide-react";
import { focusRingClassName } from "@/components/ui/focus";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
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

/**
 * The section's title, a button that opens and closes it (WAI-ARIA APG,
 * https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/, read 2026-11-12), 44 px high for a finger
 * (I-117 requirement 6.1), and the panel while it is open.
 */
export function OpeningSimulationSlot({
  deck,
  code = openingSimulationPanelCode,
}: OpeningSimulationSlotProps) {
  const t = useTranslations("deck.openingSimulation");
  const [isOpen, setIsOpen] = useState(false);
  const Chevron = isOpen ? ChevronUp : ChevronDown;
  return (
    <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4">
      <h3 className="text-xs text-[var(--text-secondary)]">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className={cn(
            focusRingClassName,
            "flex w-full items-center justify-between gap-2 text-left transition-colors hover:text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11"
          )}
        >
          {t("title")}
          <Chevron className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </h3>
      {isOpen && <OpenedSimulation deck={deck} code={code} />}
    </section>
  );
}

/** The panel once its code is there; until then, a loading sentence. */
function OpenedSimulation({
  deck,
  code,
}: Required<OpeningSimulationSlotProps>) {
  const t = useTranslations("deck.openingSimulation");
  const panel = useOnDemandPart(code, true);
  if (panel.status === "ready") {
    const Panel = panel.value;
    return <Panel deck={deck} />;
  }
  if (panel.status === "failed") {
    return <OnDemandFailure onRetry={() => void code.load()} />;
  }
  return (
    <output className="block text-xs text-[var(--text-secondary)]">
      {t("loading")}
    </output>
  );
}
