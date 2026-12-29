/**
 * The outlined "B3" tag of a deck in My Decks, on its card and in its row.
 *
 * Deck building (ui). It shows a bracket the owner chose, never our estimate:
 * the target, called "Target" (I-77 11.2), or a bracket set by hand, with a ⚙
 * and its own words (1.6). A screen reader hears the words in the tag; the eye
 * reads them once, under the list (`DeckLibraryNotes`). Not responsible for
 * which bracket that is (`libraryBracket`).
 */
import { useTranslations } from "next-intl";
import { libraryBracket } from "@/lib/deck/library-bracket";
import type { Deck } from "@/lib/deck/types";
import { BRACKET_TAG } from "./bracket-badge-styles";

/**
 * @param props.deck - the deck listed
 * @returns nothing for a deck whose format has no brackets
 */
export function LibraryBracketTag({ deck }: { readonly deck: Deck }) {
  const t = useTranslations("deck");
  const bracket = libraryBracket(deck);
  if (!bracket) return null;

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded border px-1 text-xs leading-[18px] font-medium tabular-nums ${BRACKET_TAG[bracket.level]}`}
    >
      <span className="sr-only">
        {bracket.setByHand ? t("card.manualBracket") : t("bracket.target")}{" "}
      </span>
      B{bracket.level}
      {bracket.setByHand ? " ⚙" : ""}
    </span>
  );
}
