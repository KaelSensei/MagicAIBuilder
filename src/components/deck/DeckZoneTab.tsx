"use client";
/**
 * One zone tab of the deck editor.
 *
 * Deck building (ui), drawn by `DeckZoneTabs`.
 *
 * @module deck/DeckZoneTab
 */
import { useDroppable } from "@dnd-kit/core";
import { useTranslations } from "next-intl";
import { cn } from "@/components/ui/utils";
import { zoneTabId } from "@/lib/deck/drop-targets";
import type { DeckZone } from "@/lib/deck/types";

interface DeckZoneTabProps {
  readonly zone: DeckZone;
  readonly label: string;
  /** The zone's copies. */
  readonly count: number;
  /** The copies the in-deck filter finds there, while it is on. */
  readonly found?: number;
  readonly isActive: boolean;
  readonly onSelect: (zone: DeckZone) => void;
}

/**
 * A stable cross-zone drop target that also selects its zone when clicked.
 *
 * @param props - Zone label, counts and selection callback.
 * @returns The zone tab button.
 */
export function DeckZoneTab({
  zone,
  label,
  count,
  found,
  isActive,
  onSelect,
}: DeckZoneTabProps) {
  const t = useTranslations("builder.deckFilter");
  const isFiltered = found !== undefined;
  const { setNodeRef, isOver } = useDroppable({
    id: zoneTabId(zone),
    data: { place: label },
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={() => onSelect(zone)}
      aria-pressed={isActive}
      className={cn(
        "relative flex min-h-9 items-center gap-1.5 rounded-[var(--radius-control)] px-3 py-1.5 text-[0.8125rem] font-medium transition-colors max-sm:min-h-11 max-sm:px-2 max-sm:whitespace-nowrap max-sm:outline-offset-[-2px]",
        "after:pointer-events-none after:absolute after:inset-0 after:rounded-[var(--radius-control)] after:outline after:outline-2 after:outline-offset-[-2px] after:transition-opacity",
        isOver
          ? "after:outline-[var(--accent)] after:opacity-100"
          : "after:opacity-0",
        isActive
          ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
          : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
      )}
      aria-label={
        isFiltered
          ? t("tab", { tab: label, total: count, found })
          : `${label} (${count})`
      }
    >
      {label}
      <span
        className={cn(
          "text-xs tabular-nums",
          isActive ? "text-[var(--accent-text)]" : "opacity-60"
        )}
      >
        {isFiltered ? `${found}/${count}` : count}
      </span>
    </button>
  );
}
