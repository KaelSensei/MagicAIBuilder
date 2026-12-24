/**
 * The in-deck filter: which cards of the open deck the editor shows (I-37
 * requirements 10.1, 10.3 and 10.4).
 *
 * Deck building, pure. It only hides cards from the screen: the deck's counts,
 * price, legality and statistics never read it.
 *
 * @module deck/deck-view-filter
 */
import { spellOutLigatures, stripDiacritics } from "@/lib/text/transliterate";
import { coloursOf, inCurveBucket, type CurveColour } from "./curve-breakdown";
import { primaryCardType, type CardTypeGroup } from "./deck-type-counts";
import { formatReadsGameChangers } from "./game-changer-mark";
import type { CardGroup } from "./sort";
import type { CardCategory, DeckCard } from "./types";

/** What the player asked to see. */
export interface DeckViewFilter {
  /** Words the card must hold. */
  readonly text: string;
  /** The category the card is filed under. */
  readonly category: CardCategory | null;
  /** The type the summary bar counts the card under, one per card. */
  readonly type: CardTypeGroup | null;
  /** The bar of the mana curve that counts the card: 0 to 7, where 7 is seven or more. */
  readonly manaValue: number | null;
  /** A colour of the card's mana cost, or of its identity when it has no cost. */
  readonly colour: CurveColour | null;
  /** Only the cards of Wizards' Game Changers list. */
  readonly gameChangersOnly: boolean;
}

/** The filter that hides nothing. */
export const NO_DECK_FILTER: DeckViewFilter = {
  text: "",
  category: null,
  type: null,
  manaValue: null,
  colour: null,
  gameChangersOnly: false,
};

/** The parts of a filter that pick one value of a card. */
export const DECK_FILTER_FACETS = [
  "category",
  "type",
  "manaValue",
  "colour",
] as const;

/** A part of a filter that picks one value of a card. */
export type DeckFilterFacet = (typeof DECK_FILTER_FACETS)[number];

/** Whether a filter asks for anything. */
export function isDeckFilterOn(filter: DeckViewFilter): boolean {
  return (
    filter.text.trim() !== "" ||
    filter.gameChangersOnly ||
    DECK_FILTER_FACETS.some((facet) => filter[facet] !== null)
  );
}

/**
 * The filter as a deck of this format reads it. Without brackets the Game
 * Changers mark no card and the filter offers no box for them, so a box ticked
 * before the format changed must not go on hiding cards.
 *
 * @param format - the deck's stored format
 * @param filter - the filter the player set
 * @returns `filter` itself when there is nothing to drop
 */
export function filterReadIn(
  format: string,
  filter: DeckViewFilter
): DeckViewFilter {
  return filter.gameChangersOnly && !formatReadsGameChangers(format)
    ? { ...filter, gameChangersOnly: false }
    : filter;
}

/** The words a card, one of its faces or one of its translations prints. */
export type PrintedText = Readonly<
  Pick<DeckCard, "name" | "typeLine" | "oracleText">
>;

/** Whether a card passes the filter. */
export type DeckCardMatcher = (card: DeckCard) => boolean;

/** `text` as it is compared: no case, accent, ligature or curly apostrophe. */
function fold(text: string): string {
  return stripDiacritics(spellOutLigatures(text))
    .replaceAll("’", "'")
    .toLowerCase();
}

/** A letter of an alphabet that puts spaces between words, once folded. */
const WORD_LETTER = /[a-zа-я]/;

/**
 * Whether a word of `text` starts with `wanted`. Oracle text is full of "itself"
 * and "during", which nobody means by "elf" or "ring". Japanese, Korean and
 * Chinese put no space between words, so there any position counts.
 */
function hasWordStarting(text: string, wanted: string): boolean {
  let at = text.indexOf(wanted);
  while (at !== -1) {
    if (!WORD_LETTER.test(text.charAt(at - 1))) return true;
    at = text.indexOf(wanted, at + 1);
  }
  return false;
}

/** Whether `printed` holds a folded word: anywhere in the name, or at the start of a word elsewhere. */
function holdsWord(printed: PrintedText, word: string): boolean {
  return (
    fold(printed.name).includes(word) ||
    hasWordStarting(fold(printed.typeLine), word) ||
    hasWordStarting(fold(printed.oracleText), word)
  );
}

/** Whether a card has the values the filter picks. */
function hasPickedValues(
  card: DeckCard,
  { category, type, manaValue, colour, gameChangersOnly }: DeckViewFilter
): boolean {
  return (
    (category === null || card.category === category) &&
    (type === null || primaryCardType(card) === type) &&
    (manaValue === null || inCurveBucket(card, manaValue)) &&
    (colour === null || coloursOf(card).includes(colour)) &&
    (!gameChangersOnly || card.isGameChanger)
  );
}

/**
 * Reads a filter once, for a whole deck.
 *
 * @param filter - what the player asked to see
 * @param translationOf - what a card, by its English name, reads in the player's
 *   language; null when the editor shows it in English
 * @returns the test each card goes through
 */
export function deckFilterMatcher(
  filter: DeckViewFilter,
  translationOf: (englishName: string) => PrintedText | null = () => null
): DeckCardMatcher {
  const words = fold(filter.text).split(/\s+/).filter(Boolean);
  return (card) => {
    if (!hasPickedValues(card, filter)) return false;
    const translation = translationOf(card.name);
    const printed: readonly PrintedText[] = [
      card,
      ...(card.cardFaces ?? []),
      ...(translation ? [translation] : []),
    ];
    return words.every((word) => printed.some((text) => holdsWord(text, word)));
  };
}

/**
 * The groups of a deck while the filter is on.
 *
 * @param groups - the whole deck's groups, as `groupCards` returns them
 * @param matches - the filter's test
 * @returns the groups that hold a match, in the same order, each with its
 *   matches and its full list of cards
 */
export function filterCardGroups(
  groups: readonly CardGroup[],
  matches: DeckCardMatcher
): CardGroup[] {
  return groups.flatMap((group) => {
    const cards = group.cards.filter(matches);
    return cards.length > 0 ? [{ ...group, cards, allCards: group.cards }] : [];
  });
}

/** The deck's copies of each card, by English name, over all its rows. */
export function copiesByName(
  cards: readonly DeckCard[]
): ReadonlyMap<string, number> {
  const copies = new Map<string, number>();
  for (const { name, quantity } of cards) {
    copies.set(name, (copies.get(name) ?? 0) + quantity);
  }
  return copies;
}

/**
 * The cards that joined the deck, or gained a copy, out of the player's sight.
 *
 * @param known - the copies by name when the player last changed the filter
 * @param cards - the deck's cards now
 * @param matches - the filter's test
 * @returns the English names of those the filter hides, each once
 */
export function hiddenAdditions(
  known: ReadonlyMap<string, number>,
  cards: readonly DeckCard[],
  matches: DeckCardMatcher
): readonly string[] {
  const copies = copiesByName(cards);
  const grown = cards
    .filter((card) => !matches(card))
    .map((card) => card.name)
    .filter((name) => (copies.get(name) ?? 0) > (known.get(name) ?? 0));
  return [...new Set(grown)];
}
