"use client";
/**
 * The editor's zone tabs, Main, Sideboard and Considering, each with its copies
 * and, while the in-deck filter is on, how many of them it finds (I-37 slice 6).
 *
 * Deck building (ui).
 *
 * @module deck/DeckZoneTabs
 */
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { ZONE_LABEL_KEYS } from "@/components/builder/zone-label-keys";
import { DeckZoneTab } from "@/components/deck/DeckZoneTab";
import type { DeckZone } from "@/lib/deck/types";
import { ZONES_IN_TAB_ORDER, type ZoneTally } from "@/lib/deck/zone-tally";

interface DeckZoneTabsProps {
  readonly ref: RefObject<HTMLDivElement | null>;
  readonly tally: ZoneTally;
  /** Whether the in-deck filter is on. */
  readonly isFiltered: boolean;
  readonly activeZone: DeckZone;
  readonly onSelect: (zone: DeckZone) => void;
}

/** The tabs, in a line that scrolls on its own on a phone. */
export function DeckZoneTabs({
  ref,
  tally,
  isFiltered,
  activeZone,
  onSelect,
}: DeckZoneTabsProps) {
  const t = useTranslations("builder.zones");
  return (
    <div
      ref={ref}
      className="mr-auto flex items-center gap-0 max-sm:min-w-0 max-sm:basis-full max-sm:overflow-x-auto"
    >
      {ZONES_IN_TAB_ORDER.map((zone) => (
        <DeckZoneTab
          key={zone}
          zone={zone}
          label={t(ZONE_LABEL_KEYS[zone])}
          count={tally[zone].total}
          found={isFiltered ? tally[zone].shown : undefined}
          isActive={activeZone === zone}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
