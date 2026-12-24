"use client";
/**
 * The deck's text in the reader's words: the sections the Text view shows and the
 * printed page repeats, from one reading of the deck.
 *
 * Deck building (ui), loaded with `TextView`. `deck-text` decides which cards
 * each section holds; this names them, and adds the costs and prices the player
 * asked for.
 *
 * @module deck/use-text-sections
 */
import { useLocale, useTranslations } from "next-intl";
import { headedCards, useGroupCount } from "@/components/deck/DeckGroupHeading";
import { useManaCostWords } from "@/hooks/useManaCostWords";
import { formatUsdPrice } from "@/i18n/number-format";
import type { DeckTextPart } from "@/lib/deck/deck-text";
import type { CardGroup } from "@/lib/deck/sort";
import type { DeckCard } from "@/lib/deck/types";
import { useDeckTextPreferencesStore } from "@/lib/ui/deck-text-preferences";

/** One card of the text. */
export interface TextLine {
  readonly id: string;
  readonly quantity: number;
  /** The name in the player's language, where the card has one. */
  readonly name: string;
  /** The cost as Scryfall writes it, when it is asked for and the card has one. */
  readonly manaCost?: string;
  /** The same cost, read aloud. */
  readonly costInWords?: string;
  /** The price of one copy, or the words for none, when it is asked for. */
  readonly price?: string;
}

/** A heading of the text, and the lines under it. */
export interface TextSection {
  readonly id: string;
  readonly title: string;
  /** How many cards it has or, under the filter, how many of them match. */
  readonly count: string;
  /** All its cards, for the subtotal, when prices are asked for. */
  readonly pricedCards?: readonly DeckCard[];
  readonly lines: readonly TextLine[];
  /** The group the player can fold; none for a place of the deck, or under the filter. */
  readonly foldable?: CardGroup;
}

/** What a text shows, and in which words. */
interface TextSectionOptions {
  /** Names a group of the main deck in the reader's language. */
  readonly groupName: (group: CardGroup) => string;
  /** Names a card in the reader's language; its English name by default. */
  readonly cardName?: (englishName: string) => string;
  /** Whether the reader may ask for the prices; without them none shows. */
  readonly hasPrices?: boolean;
}

/** Turns a card into its line. */
function useTextLine(
  showPrice: boolean,
  cardName: (englishName: string) => string
): (card: DeckCard) => TextLine {
  const t = useTranslations("deck.stats");
  const locale = useLocale();
  const wordsOf = useManaCostWords();
  const showManaCost = useDeckTextPreferencesStore((s) => s.manaCost);
  const priceOf = ({ price }: DeckCard) =>
    price === null ? t("groupNoPrice") : formatUsdPrice(locale, price);
  return (card) => ({
    id: card.id,
    quantity: card.quantity,
    name: cardName(card.name),
    ...(showManaCost && card.manaCost !== ""
      ? { manaCost: card.manaCost, costInWords: wordsOf(card.manaCost) }
      : {}),
    price: showPrice ? priceOf(card) : undefined,
  });
}

/**
 * The sections of a deck's text.
 *
 * @param parts - the text, as `deckText` returns it
 * @param options - how its groups are named, and whether prices may show
 */
export function useTextSections(
  parts: readonly DeckTextPart[],
  {
    groupName,
    cardName = (englishName) => englishName,
    hasPrices = true,
  }: TextSectionOptions
): readonly TextSection[] {
  const t = useTranslations("deck.export.registrationSheet");
  const showPrice = useDeckTextPreferencesStore((s) => s.price) && hasPrices;
  const countOf = useGroupCount();
  const lineOf = useTextLine(showPrice, cardName);
  return parts.map(({ kind, group }) => {
    const headed = headedCards(group);
    return {
      id: `${kind}-${group.key}`,
      title: kind === "group" ? groupName(group) : t(kind),
      count: countOf(headed),
      pricedCards: showPrice ? headed.cards : undefined,
      lines: group.cards.map(lineOf),
      foldable: kind === "group" && !group.allCards ? group : undefined,
    };
  });
}
