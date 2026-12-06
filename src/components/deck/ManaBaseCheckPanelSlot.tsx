"use client";
/**
 * Lazy entry to the Stats panel's Mana base check (I-58 slice 3, I-71
 * slice 7).
 *
 * Deck building (ui). `DeckStats` renders this slot instead of
 * `ManaBaseCheckPanel`: the check sits below the Stats panel's first screen,
 * so its sections and reference lines arrive in a chunk of their own instead
 * of the builder's first load (`perf-budgets.json`). The builder still
 * computes the check (`buildManaBaseCheck`); only its rendering waits.
 *
 * @module deck/ManaBaseCheckPanelSlot
 */
import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { ManaBaseCheck } from "@/lib/deck/mana-base-check";
import type { ManaBaseCheckPanel } from "./ManaBaseCheckPanel";
import {
  MANA_BASE_CHECK_FRAME,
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
 * `ManaBaseCheckPanel`, loaded on demand, with the same props. Until the chunk
 * arrives the section renders nothing; it appears in place, before Mana
 * Alignment, as soon as the chunk lands. When the chunk fails to load, the
 * section says so in its place, under its title, with Try again.
 */
export function ManaBaseCheckPanelSlot({
  check,
  code = manaBaseCheckPanelCode,
}: ManaBaseCheckPanelSlotProps) {
  const panel = useOnDemandPart(code, true);
  if (panel.status === "failed") {
    return (
      <ManaBaseCheckFrame>
        <OnDemandFailure onRetry={() => void code.load()} />
      </ManaBaseCheckFrame>
    );
  }
  if (panel.status !== "ready") return null;
  const Panel = panel.value;
  return <Panel check={check} />;
}

/** The check's section card and title, around what stands in for the panel. */
function ManaBaseCheckFrame({ children }: { readonly children: ReactNode }) {
  const t = useTranslations("deck.manaBaseCheck");
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={MANA_BASE_CHECK_FRAME}>
      <h3 id={titleId} className={MANA_BASE_CHECK_TITLE}>
        {t("title")}
      </h3>
      {children}
    </section>
  );
}
