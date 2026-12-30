"use client";
/**
 * What a press on a search result does and what the marks of a result mean,
 * behind an info button (I-64 requirement 4.5).
 *
 * Card catalog, search panel (ui), in the header row of `SearchResults`.
 *
 * @module search/SearchResultsHelp
 */
import { useTranslations } from "next-intl";
import type { SearchPress } from "@/components/card/search-press";
import { HelpTip } from "@/components/help/HelpTip";

/**
 * @param props.press - what a press on a card does; the printings by default
 */
export function SearchResultsHelp({
  press = "printing",
}: {
  readonly press?: SearchPress;
}) {
  const t = useTranslations("search.resultsHelp");
  return (
    <HelpTip
      label={t("about")}
      explains={{ text: `${t(`press.${press}`)} ${t("marks")}` }}
      // Under a finger, its 44 px take the header row's padding.
      className="mr-auto ml-0.5 [@media(pointer:coarse)]:-my-1.5"
    />
  );
}
