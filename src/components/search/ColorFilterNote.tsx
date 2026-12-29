"use client";
/**
 * What the chosen colours of the search filters find, in words: the match of
 * two colours or more, or Colorless.
 *
 * Card catalog, search filters panel. A hover title on each button would hide
 * it from touch and keyboard (I-64 requirement 4.5).
 *
 * @module search/ColorFilterNote
 */
import { useTranslations } from "next-intl";
import type { SearchFilters } from "@/lib/scryfall/search-types";

interface ColorFilterNoteProps {
  readonly filters: Pick<
    SearchFilters,
    "colors" | "colorMode" | "colorlessFilter"
  >;
}

/** @returns nothing while no choice needs an explanation, such as one colour alone */
export function ColorFilterNote({ filters }: ColorFilterNoteProps) {
  const t = useTranslations("search");
  const words = () => {
    if (filters.colorlessFilter) return t("filters.colorless");
    if (filters.colors.length < 2) return null;
    return t(`colorMode.${filters.colorMode ?? "or"}Title`);
  };
  const note = words();
  if (note === null) return null;

  return <p className="mt-1 text-xs text-[var(--text-secondary)]">{note}</p>;
}
