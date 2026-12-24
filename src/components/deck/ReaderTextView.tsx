"use client";
/**
 * The Text view of a deck someone else built (I-37 requirement 2.8): every
 * card's name under the page's categories, to read, copy and print.
 *
 * Deck building (ui), loaded on demand by `ReadOnlyDeckList` on the public deck
 * page and the share page. `reader-deck-text` decides what it holds; the page of
 * the text is the builder's (`DeckTextPage`). It shows no price, as neither page
 * does.
 *
 * @module deck/ReaderTextView
 */
import { useTranslations } from "next-intl";
import { DeckTextPage } from "@/components/deck/DeckTextPage";
import {
  useCategoryName,
  type CardGroup,
  type ReadOnlyCard,
  type ReadOnlyDeck,
} from "@/components/deck/ReadOnlyCardGroups";
import { TextSectionBlock } from "@/components/deck/TextSectionBlock";
import { useTextSections } from "@/components/deck/use-text-sections";
import { publicDeckCardCount } from "@/lib/deck/public-deck-card-count";
import { readerDeckText } from "@/lib/deck/reader-deck-text";

/** What the page hands to the view. */
export interface ReaderTextViewProps {
  readonly deck: ReadOnlyDeck;
  /** The commander, its partner and its companion, when the deck has them. */
  readonly commandZone: readonly ReadOnlyCard[];
  /** Every other card of the deck, whatever category is chosen. */
  readonly cards: readonly ReadOnlyCard[];
  /** The categories on the page, in its order. */
  readonly groups: readonly CardGroup[];
  /** Whether the reader chose one category, which leaves the command zone out. */
  readonly isFiltered: boolean;
}

/**
 * How many cards the text holds: "100 cards" or, for one category, "12 of 100
 * cards". It counts as the page's title does: the Sideboard, Considering and the
 * companion stay out.
 */
function useCardCount({
  commandZone,
  cards,
  groups,
  isFiltered,
}: ReaderTextViewProps): string {
  const t = useTranslations("builder.textView");
  const total = publicDeckCardCount([...commandZone, ...cards]);
  if (!isFiltered) return t("count", { total });
  const shown = publicDeckCardCount(groups.flatMap((group) => group.cards));
  return t("filteredCount", { shown, total });
}

/** The deck in columns of names, with its copy and its printed page. */
export function ReaderTextView(props: ReaderTextViewProps) {
  const { deck, commandZone, groups, isFiltered } = props;
  const t = useTranslations("builder.textView");
  const categoryName = useCategoryName();
  const count = useCardCount(props);
  const { format, parts, copy } = readerDeckText({
    format: deck.format,
    commandZone: isFiltered ? [] : commandZone,
    groups,
  });
  const sections = useTextSections(parts, {
    groupName: ({ key }) => categoryName(key),
    hasPrices: false,
  });
  return (
    <DeckTextPage
      deckName={deck.name}
      format={format}
      count={count}
      notes={isFiltered ? t("filtered") : ""}
      text={copy}
      hasPrices={false}
      sections={sections}
      renderSection={(section) => (
        <TextSectionBlock key={section.id} section={section} />
      )}
    />
  );
}
