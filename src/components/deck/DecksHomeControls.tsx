"use client";

/**
 * The grid/list view switch and the sort order of My Decks, beside its search
 * field, and on a row of their own under it on a phone.
 *
 * The view switch is the shared `SegmentedControl`, so it is a named group
 * whose chosen view is marked without colour alone, like the other segmented
 * controls of the app (I-04, design audit S3).
 *
 * @module components/deck/DecksHomeControls
 */
import { useTranslations } from "next-intl";
import { fieldShellClassName } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cn } from "@/components/ui/utils";
import {
  formatDecksSort,
  parseDecksSort,
  type DecksSort,
  type DecksViewMode,
} from "@/lib/deck/deck-listing";

/** The current view and sort of My Decks, and the toolbar's handlers. */
export type DecksHomeControlsProps = {
  readonly viewMode: DecksViewMode;
  readonly sort: DecksSort;
  readonly onSetViewMode: (mode: DecksViewMode) => void;
  readonly onSetSort: (sort: DecksSort) => void;
};

/**
 * Renders the My Decks toolbar. It holds no state: the page owns the view and
 * the sort, and each control reports the player's choice through its handler.
 *
 * @param props - see {@link DecksHomeControlsProps}
 */
export function DecksHomeControls({
  viewMode,
  sort,
  onSetViewMode,
  onSetSort,
}: DecksHomeControlsProps) {
  const t = useTranslations("deck");

  return (
    <div className="flex w-full gap-2 sm:w-auto">
      {/*
       * `touch`: 32 px options; `h-10` makes the track level with the search
       * field and the sort select. A hairline shows how far the track
       * reaches, since its fill is the page's own `--background`; the chosen
       * option carries the 3:1 outline that identifies the control. On a coarse
       * pointer each option is 44 px, the track grows with them, and the select
       * stretches to the same height (I-117 requirement 6.1).
       */}
      <SegmentedControl
        aria-label={t("controls.viewMode")}
        size="touch"
        className="h-10 shrink-0 border border-[var(--line)] [@media(pointer:coarse)]:h-auto"
        options={[
          { value: "grid", label: t("controls.grid") },
          { value: "list", label: t("controls.list") },
        ]}
        value={viewMode}
        onChange={onSetViewMode}
      />

      <select
        value={formatDecksSort(sort)}
        onChange={(event) => {
          const chosen = parseDecksSort(event.target.value);
          if (chosen) onSetSort(chosen);
        }}
        className={cn(
          fieldShellClassName,
          "h-10 min-w-0 flex-1 px-3 sm:flex-none [@media(pointer:coarse)]:h-auto [@media(pointer:coarse)]:min-h-11"
        )}
        aria-label={t("controls.sortDecks")}
      >
        <option value="updatedAt:desc">
          {t("controls.sortUpdatedNewest")}
        </option>
        <option value="updatedAt:asc">{t("controls.sortUpdatedOldest")}</option>
        <option value="name:asc">{t("controls.sortNameAsc")}</option>
        <option value="name:desc">{t("controls.sortNameDesc")}</option>
        <option value="bracket:asc">{t("controls.sortBracketAsc")}</option>
        <option value="bracket:desc">{t("controls.sortBracketDesc")}</option>
      </select>
    </div>
  );
}
