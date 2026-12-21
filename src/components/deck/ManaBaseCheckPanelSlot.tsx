"use client";
/**
 * Lazy entry to the Stats panel's Mana base check (I-58 slice 3, I-71
 * slice 7).
 *
 * Deck building (ui). `DeckStats` renders this slot instead of
 * `ManaBaseCheckPanel`: the check sits below the Stats panel's first screen,
 * so its sections and reference lines arrive in a chunk of their own instead
 * of the builder's first load (`perf-budgets.json`). The builder still
 * computes the land count and the formula (`buildManaBaseCheck`); the colours'
 * targets and sources (`checkColours`) wait for the chunk with the rendering.
 *
 * @module deck/ManaBaseCheckPanelSlot
 */
import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { ManaBaseCheck } from "@/lib/deck/mana-base-check";
import type { ManaBaseCheckPanel } from "./ManaBaseCheckPanel";
import {
  MANA_BASE_CHECK_FRAME,
  MANA_BASE_CHECK_MIN_HEIGHT,
  MANA_BASE_CHECK_TITLE,
} from "./mana-base-check-layout";

/** The panel's code, in a chunk of its own. */
export const manaBaseCheckPanelCode = onDemandPart("ManaBaseCheckPanel", () =>
  import("./ManaBaseCheckPanel").then((module) => module.ManaBaseCheckPanel)
);

/** What `DeckStats` passes to the check. */
interface ManaBaseCheckPanelSlotProps {
  /** The model `buildManaBaseCheck` returned for the deck. */
  readonly check: ManaBaseCheck;
  /** The panel's code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof ManaBaseCheckPanel>;
}

/**
 * `ManaBaseCheckPanel`, loaded on demand, with the same props.
 *
 * Until the chunk arrives, a stand-in holds the panel's place before Mana
 * Alignment: the check's card and title, busy, with faint bars, as tall as a
 * Commander deck's check, so nothing below moves when the panel replaces it.
 * When the chunk fails to load, the card says so under its title, with Try
 * again.
 */
export function ManaBaseCheckPanelSlot({
  check,
  code = manaBaseCheckPanelCode,
}: ManaBaseCheckPanelSlotProps) {
  const panel = useOnDemandPart(code, true);
  if (panel.status === "ready") {
    const Panel = panel.value;
    return <Panel check={check} />;
  }
  if (panel.status === "failed") {
    return (
      <ManaBaseCheckFrame>
        <OnDemandFailure onRetry={() => void code.load()} />
      </ManaBaseCheckFrame>
    );
  }
  return (
    <ManaBaseCheckFrame
      busy
      className={
        check.kind === "commander" ? MANA_BASE_CHECK_MIN_HEIGHT : undefined
      }
    >
      <CheckSkeleton />
    </ManaBaseCheckFrame>
  );
}

/** What the check's card holds around a stand-in for the panel. */
interface ManaBaseCheckFrameProps {
  readonly children: ReactNode;
  /** The panel's code is on its way. */
  readonly busy?: boolean;
  /** Added to the card's own classes: the height it holds. */
  readonly className?: string;
}

/** The check's section card and title, around what stands in for the panel. */
function ManaBaseCheckFrame({
  children,
  busy = false,
  className,
}: ManaBaseCheckFrameProps) {
  const t = useTranslations("deck.manaBaseCheck");
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      aria-busy={busy || undefined}
      className={cn(MANA_BASE_CHECK_FRAME, className)}
    >
      <h3 id={titleId} className={MANA_BASE_CHECK_TITLE}>
        {t("title")}
      </h3>
      {children}
    </section>
  );
}

/** Faint bars where the check's figures will be; decoration only. */
function CheckSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-2 motion-safe:animate-pulse">
      <div className="h-3 w-2/3 rounded bg-[var(--surface-hover)]" />
      <div className="h-3 w-1/2 rounded bg-[var(--surface-hover)]" />
      <div className="h-3 w-3/4 rounded bg-[var(--surface-hover)]" />
    </div>
  );
}
