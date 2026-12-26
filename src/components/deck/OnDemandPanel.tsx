"use client";
/**
 * A panel of the Stats column whose code loads on demand (I-71 slice 7).
 *
 * Deck building (ui). The column is read from the top, and the panels under its
 * first screen need not weigh on the builder's first load
 * (`perf-budgets.json`). Until a panel's code is there, its card, title and
 * height hold its place, so what follows does not move.
 *
 * @module deck/OnDemandPanel
 */
import { useId, type ReactNode } from "react";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import type { OnDemandPart } from "@/lib/async/on-demand-part";

/** What stands in a panel's place: the panel's own card and title, with its classes. */
export interface PanelStandIn {
  readonly title: string;
  /** The heading's level in the loaded panel. */
  readonly heading: "h2" | "h3";
  /** The card's padding. */
  readonly frameClass: string;
  readonly titleClass: string;
  /** The least height the panel has once drawn. */
  readonly heightClass: string;
}

interface OnDemandPanelProps<Props extends object> {
  readonly code: OnDemandPart<(props: Props) => ReactNode>;
  /** What the panel receives once it is there. */
  readonly view: Props;
  readonly standIn: PanelStandIn;
}

/**
 * The panel, or its place while its code is on its way; when the code fails to
 * load, the place says so under the panel's title, with Try again.
 */
export function OnDemandPanel<Props extends object>({
  code,
  view,
  standIn,
}: OnDemandPanelProps<Props>) {
  const titleId = useId();
  const panel = useOnDemandPart(code, true);
  if (panel.status === "ready") return <panel.value {...view} />;
  const { heading: Heading } = standIn;
  const hasFailed = panel.status === "failed";
  return (
    <section
      aria-labelledby={titleId}
      aria-busy={!hasFailed || undefined}
      className={cn(
        "rounded-lg border border-[var(--line)] bg-[var(--surface)]",
        standIn.frameClass,
        !hasFailed && standIn.heightClass
      )}
    >
      <Heading id={titleId} className={standIn.titleClass}>
        {standIn.title}
      </Heading>
      {hasFailed && <OnDemandFailure onRetry={() => void code.load()} />}
    </section>
  );
}
