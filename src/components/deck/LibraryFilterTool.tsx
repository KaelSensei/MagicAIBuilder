"use client";
/**
 * The Filter tool of My Decks: the button with its count, and the panel that
 * holds the trait fields and the card fields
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
import { DeckCardFilterFields } from "@/components/deck/DeckCardFilterFields";
import { DeckTraitFilterFields } from "@/components/deck/DeckTraitFilterFields";
import { LibraryTool } from "@/components/deck/LibraryTool";
import type { LibraryFilters } from "@/hooks/useLibraryFilters";
import type { LibraryCardSearch } from "@/lib/deck/library-card-filter";

interface LibraryFilterToolProps {
  readonly filters: LibraryFilters;
  /** The state of the search the card fields started. */
  readonly cardSearch: LibraryCardSearch;
}

/** The tool; render it in the library's toolbar row, as `LibraryTool` asks. */
export function LibraryFilterTool({
  filters,
  cardSearch,
}: LibraryFilterToolProps) {
  const t = useTranslations("deck");

  return (
    <LibraryTool
      label={t("home.cardFilter.toggle")}
      icon={ListFilter}
      activeCount={filters.conditionCount}
    >
      <div className="flex flex-col gap-5">
        <DeckTraitFilterFields
          filter={filters.traitFilter}
          onChange={filters.setTraitFilter}
        />
        <DeckCardFilterFields
          filter={filters.cardFilter}
          onChange={filters.setCardFilter}
          search={cardSearch}
        />
      </div>
    </LibraryTool>
  );
}
