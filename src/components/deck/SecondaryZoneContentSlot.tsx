"use client";
/**
 * Lazy entry to the sideboard and considering lists (I-71 slice 7).
 *
 * Deck building (ui). `DeckEditor` keeps this slot on the page whatever its
 * zone, so the lists' code loads once the page is idle, before the player opens
 * a tab, and stays out of the builder's first load (`perf-budgets.json`).
 *
 * @module deck/SecondaryZoneContentSlot
 */
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { useOnDemandPart, useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { DeckZone } from "@/lib/deck/types";
import type {
  SecondaryZoneContent,
  SecondaryZoneContentProps,
} from "./SecondaryZoneContent";

/** The lists' code, in a chunk of its own. */
export const secondaryZoneCode = onDemandPart("SecondaryZoneContent", () =>
  import("./SecondaryZoneContent").then((module) => module.SecondaryZoneContent)
);

interface SecondaryZoneContentSlotProps extends Omit<
  SecondaryZoneContentProps,
  "zone"
> {
  /** The open zone; the slot draws nothing for the main one. */
  readonly zone: DeckZone;
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof SecondaryZoneContent>;
}

/**
 * The open side zone's list. Before its code arrives, its place stays empty at
 * the list's own least height; when the code fails to load, it says so, with
 * Try again.
 */
export function SecondaryZoneContentSlot({
  zone,
  code = secondaryZoneCode,
  ...list
}: SecondaryZoneContentSlotProps) {
  useWarmUpWhenIdle(code);
  const content = useOnDemandPart(code, zone !== "main");
  if (zone === "main") return null;
  if (content.status === "ready") {
    // Keyed by zone: cards ticked in one are not ticked in the other.
    return <content.value key={zone} zone={zone} {...list} />;
  }
  if (content.status === "failed") {
    return <OnDemandFailure onRetry={() => void code.load()} />;
  }
  return <div aria-busy="true" className="min-h-24" />;
}
