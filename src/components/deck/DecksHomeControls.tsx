"use client";

/**
 * The grid/list view switch and the sort order of My Decks, beside its search
 * field (from the `sm` breakpoint up).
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
import type {
  DecksSortDir,
  DecksSortKey,
  DecksViewMode,
} from "@/lib/deck/deck-listing";

/** The current view and sort of My Decks, and the toolbar's handlers. */
export type DecksHomeControlsProps = {
  readonly viewMode: DecksViewMode;
  readonly sortKey: DecksSortKey;
  readonly sortDir: DecksSortDir;
  readonly onSetViewMode: (mode: DecksViewMode) => void;
  readonly onSetSort: (key: DecksSortKey, dir: DecksSortDir) => void;
};

/**
 * Renders the My Decks toolbar. It holds no state: the page owns the view and
 * the sort, and each control reports the player's choice through its handler.
 *
 * @param props - see {@link DecksHomeControlsProps}
 */
export function DecksHomeControls({
  viewMode,
  sortKey,
  sortDir,
  onSetViewMode,
  onSetSort,
}: DecksHomeControlsProps) {
  const t = useTranslations("deck");

  return (
    <div className="hidden items-center gap-2 sm:flex">
      {/*
       * `md`: 32 px options; `h-10` makes the track level with the search
       * field and the sort select. A hairline shows how far the track
       * reaches, since its fill is the page's own `--background`; the chosen
       * option carries the 3:1 outline that identifies the control.
       */}
      <SegmentedControl
        aria-label={t("controls.viewMode")}
        size="md"
        className="h-10 border border-[var(--line)]"
        options={[
          { value: "grid", label: t("controls.grid") },
          { value: "list", label: t("controls.list") },
        ]}
        value={viewMode}
        onChange={onSetViewMode}
      />

      <select
        value={`${sortKey}:${sortDir}`}
        onChange={(e) => {
          const [k, d] = e.target.value.split(":");
          if (k === "updatedAt" || k === "name" || k === "bracket") {
            const nextKey: DecksSortKey = k;
            if (d === "asc" || d === "desc") {
              const nextDir: DecksSortDir = d;
              onSetSort(nextKey, nextDir);
            }
          }
        }}
        className={cn(fieldShellClassName, "h-10 px-3")}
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
