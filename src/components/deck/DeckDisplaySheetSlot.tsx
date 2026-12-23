"use client";
/**
 * The phone's button for the deck's display controls, and the lazy entry to the
 * sheet it opens (I-117, I-71 slice 7).
 *
 * Deck building (ui). `DeckEditor` puts the button beside the zone tabs, and
 * `MainZoneToolbar`, which holds the filter and the selection, renders the
 * sheet. The sheet's code arrives in a chunk of its own, once the page is idle
 * or at the first press, and stays out of the builder's first load
 * (`perf-budgets.json`).
 *
 * @module deck/DeckDisplaySheetSlot
 */
import { Settings2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, type RefObject } from "react";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { DEFAULT_SORT_PREFERENCE } from "@/lib/deck/sort";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckDisplaySheetProps } from "./DeckDisplaySheet";

/** The sheet's code, in a chunk of its own. */
export const deckDisplaySheetCode = onDemandPart("DeckDisplaySheet", () =>
  import("./DeckDisplaySheet").then((module) => module.DeckDisplaySheet)
);

interface DeckDisplayButtonProps {
  readonly ref: RefObject<HTMLButtonElement | null>;
  readonly onClick: () => void;
}

/**
 * Opens the sheet, on a phone. Under the zone tabs, a line says the sort and the
 * grouping when they are not the default ones: the sheet hides what is chosen.
 */
export function DeckDisplayButton({ ref, onClick }: DeckDisplayButtonProps) {
  const t = useTranslations("builder");
  const choiceId = useId();
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={t("viewMode.toolbar")}
        aria-describedby={choiceId}
        aria-haspopup="dialog"
        onClick={onClick}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-secondary)] outline-offset-[-2px] sm:hidden"
      >
        <Settings2 className="h-4 w-4" aria-hidden="true" />
      </button>
      <p
        id={choiceId}
        className="basis-full px-2 text-xs text-[var(--text-secondary)] [&:not(:empty)]:pb-1.5 sm:hidden"
      >
        <OwnSortAndGrouping />
      </p>
    </>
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
