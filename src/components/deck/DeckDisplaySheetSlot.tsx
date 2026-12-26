"use client";
/**
 * The lazy entry to the phone's sheet of the deck's display controls (I-117,
 * I-71 slice 7), and the line that says what is chosen in it.
 *
 * Deck building (ui). Layout, in the builder's phone toolbar, opens the sheet;
 * `DeckEditor` puts the line under the zone tabs, and `MainZoneToolbar`, which
 * holds the filter and the selection, renders the sheet. The sheet's code arrives in a chunk of its own, once the page is idle
 * or at the first press, and stays out of the builder's first load
 * (`perf-budgets.json`).
 *
 * @module deck/DeckDisplaySheetSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { DEFAULT_SORT_PREFERENCE } from "@/lib/deck/sort";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckDisplaySheetProps } from "./DeckDisplaySheet";

/** The sheet's code, in a chunk of its own. */
export const deckDisplaySheetCode = onDemandPart("DeckDisplaySheet", () =>
  import("./DeckDisplaySheet").then((module) => module.DeckDisplaySheet)
);

/** The id of {@link DeckDisplayChoice}, which describes the button that opens the sheet. */
export const DECK_DISPLAY_CHOICE_ID = "deck-display-choice";

/**
 * On a phone, says the sort and the grouping when they are not the default ones:
 * the sheet hides what is chosen.
 */
export function DeckDisplayChoice() {
  return (
    <p
      id={DECK_DISPLAY_CHOICE_ID}
      className="basis-full px-2 text-xs text-[var(--text-secondary)] [&:not(:empty)]:pb-1.5 sm:hidden"
    >
      <OwnSortAndGrouping />
    </p>
  );
}

/** "Price (descending) · By Color", or nothing under the default choice. */
function OwnSortAndGrouping() {
  const t = useTranslations("builder.sort");
  const sortField = useDeckStore((s) => s.sortField);
  const sortDirection = useDeckStore((s) => s.sortDirection);
  const groupBy = useDeckStore((s) => s.groupBy);
  const isDefault =
    sortField === DEFAULT_SORT_PREFERENCE.sortField &&
    sortDirection === DEFAULT_SORT_PREFERENCE.sortDirection &&
    groupBy === DEFAULT_SORT_PREFERENCE.groupBy;
  if (isDefault) return null;
  const direction = t(sortDirection === "asc" ? "ascending" : "descending");
  const field = t(`fields.${sortField}`);
  const group = t(`groups.${groupBy}`);
  return `${field} ${direction} · ${group}`;
}

interface DeckDisplaySheetSlotProps extends DeckDisplaySheetProps {
  readonly open: boolean;
}

/** `DeckDisplaySheet`, loaded on demand and mounted only while it is open. */
export function DeckDisplaySheetSlot({
  open,
  ...sheet
}: DeckDisplaySheetSlotProps) {
  const t = useTranslations("builder.viewMode");
  return (
    <OnDemandDialog
      part={deckDisplaySheetCode}
      open={open}
      title={t("toolbar")}
      onClose={sheet.onClose}
    >
      {(DeckDisplaySheet) => open && <DeckDisplaySheet {...sheet} />}
    </OnDemandDialog>
  );
}
