"use client";
/**
 * The Filter tool of My Decks: the button with its count, and the panel that
 * holds the trait fields, the card fields and the button that empties them
 * (I-01, the library filter line of
 * `docs/product/specs/i01-deck-editor-workflow.md`).
 *
 * Deck-building context, UI. Not responsible for the choices themselves
 * (`useLibraryFilters`) or for the card search (`useLibraryCardSearch`).
 *
 * @module components/deck/LibraryFilterTool
 */
import { ListFilter } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { DeckCardFilterFields } from "@/components/deck/DeckCardFilterFields";
import { DeckTraitFilterFields } from "@/components/deck/DeckTraitFilterFields";
import { LibraryTool } from "@/components/deck/LibraryTool";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { LibraryFilters } from "@/hooks/useLibraryFilters";
import type { LibraryCardSearch } from "@/lib/deck/library-card-filter";
import type { Deck } from "@/lib/deck/types";

interface LibraryFilterToolProps {
  /** The player's whole library, whose commanders are offered. */
  readonly decks: readonly Deck[];
  readonly filters: LibraryFilters;
  /** The state of the search the card fields started. */
  readonly cardSearch: LibraryCardSearch;
}

/** The tool; render it in the library's toolbar row, as `LibraryTool` asks. */
export function LibraryFilterTool({
  decks,
  filters,
  cardSearch,
}: LibraryFilterToolProps) {
  const t = useTranslations("deck");
  const fields = useRef<HTMLDivElement>(null);

  // The button goes with the last condition, so focus moves to the fields.
  function handleClear(): void {
    filters.clearFilters();
    fields.current?.focus({ preventScroll: true });
  }

  return (
    <LibraryTool
      label={t("home.cardFilter.toggle")}
      icon={ListFilter}
      activeCount={filters.conditionCount}
    >
      <div
        ref={fields}
        tabIndex={-1}
        className="flex flex-col gap-5 outline-none"
      >
        <DeckTraitFilterFields
          decks={decks}
          filter={filters.traitFilter}
          onChange={filters.setTraitFilter}
        />
        <DeckCardFilterFields
          filter={filters.cardFilter}
          onChange={filters.setCardFilter}
          search={cardSearch}
        />
        {filters.conditionCount > 0 && (
          <Button
            variant="secondary"
            onClick={handleClear}
            className={cn("self-start", TOUCH_MIN_HEIGHT)}
          >
            {t("home.traitFilter.clear")}
          </Button>
        )}
      </div>
    </LibraryTool>
  );
}
