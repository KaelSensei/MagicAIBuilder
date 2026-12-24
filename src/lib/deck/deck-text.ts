/**
 * The deck as text (I-37 requirement 2.6): the cards under their headings, from
 * the command zone to the Sideboard, for the Text view, its copy and its printed
 * page, so that the three always hold the same cards.
 *
 * Deck building, pure. The main deck's groups come from the editor. Considering
 * is not part of the deck, and is left out. Not responsible for naming a heading
 * in the reader's language (`TextView`), nor for the files of the export dialog
 * (`exports/`).
 *
 * @module deck/deck-text
 */
import { filterCardGroups, type DeckCardMatcher } from "./deck-view-filter";
import { exportToText } from "./import";
import { leftoverCommandersOf } from "./leftover-commander";
import { sortCards, type CardGroup, type SortPreference } from "./sort";
import type { Deck, DeckCard } from "./types";
import { cardsFromZoneSource } from "./zone-source";

/**
 * What a heading of the text stands for: a group of the main deck, or a place of
 * the deck. `mainDeck` holds a commander the deck's format does not have.
 */
export type DeckTextKind =
  | "commander"
  | "oathbreaker"
  | "companion"
  | "mainDeck"
  | "group"
  | "sideboard";

/** A heading of the text, and the cards under it. */
export interface DeckTextPart {
  readonly kind: DeckTextKind;
  /** The cards; under the in-deck filter, the matches, and all of them in `allCards`. */
  readonly group: CardGroup;
}

/** What the text reads from a deck: its format, its command zone and its rows. */
export type DeckOfText = Pick<
  Deck,
  "format" | "commander" | "partner" | "companion" | "cards" | "maybeboard"
>;

/** What the text is made of. */
export interface DeckTextSource {
  readonly deck: DeckOfText;
  /** The main deck's groups, as the editor shows them, filter included. */
  readonly groups: readonly CardGroup[];
  /** The in-deck filter's test, while it is on. */
  readonly matches?: DeckCardMatcher;
  /** The order the player chose, which the Sideboard follows too. */
  readonly sort: Pick<SortPreference, "sortField" | "sortDirection">;
}

/**
 * Where the cards of the two commander slots go. CR 903.3: a format without a
 * commander reads them as cards of the main deck. An Oathbreaker deck has its
 * own word (https://oathbreakermtg.org/rules/, read 2026-12-23).
 */
function commandZoneKind(deck: DeckOfText): DeckTextKind {
  if (leftoverCommandersOf(deck).length > 0) return "mainDeck";
  return deck.format === "oathbreaker" ? "oathbreaker" : "commander";
}

/** A place of the deck and what the filter keeps of it; nothing without a card. */
function partOf(
  kind: DeckTextKind,
  cards: DeckCard[],
  matches: DeckCardMatcher | undefined
): readonly DeckTextPart[] {
  if (cards.length === 0) return [];
  const whole = [{ key: kind, cards }];
  const shown = matches ? filterCardGroups(whole, matches) : whole;
  return shown.map((group) => ({ kind, group }));
}

/**
 * The deck's headings and cards, in reading order: the command zone, the
 * companion, the main deck's groups, the Sideboard. A heading without a card is
 * left out.
 */
export function deckText({
  deck,
  groups,
  matches,
  sort,
}: DeckTextSource): readonly DeckTextPart[] {
  const commanders = [deck.commander, deck.partner].filter(
    (card) => card !== null
  );
  const sideboard = cardsFromZoneSource(deck).filter(
    (card) => card.zone === "sideboard"
  );
  return [
    ...partOf(commandZoneKind(deck), commanders, matches),
    ...partOf("companion", deck.companion ? [deck.companion] : [], matches),
    ...groups
      .filter((group) => group.cards.length > 0)
      .map((group): DeckTextPart => ({ kind: "group", group })),
    ...partOf(
      "sideboard",
      sortCards(sideboard, sort.sortField, sort.sortDirection),
      matches
    ),
  ];
}

/**
 * The text as a decklist the app's import reads back with the same cards and
 * counts. It has no cost, no price and no group heading, which an import would
 * read as part of a card's name, or as a card.
 *
 * @param deck - the deck the text was made from
 * @param parts - the text, as {@link deckText} returns it
 */
export function deckTextToCopy(
  deck: Pick<Deck, "commander" | "partner" | "companion">,
  parts: readonly DeckTextPart[]
): string {
  const cardsOf = (...kinds: readonly DeckTextKind[]) =>
    parts
      .filter(({ kind }) => kinds.includes(kind))
      .flatMap(({ group }) => group.cards);
  const apart = new Set(cardsOf("commander", "oathbreaker", "companion"));
  /** The card of a slot, unless the filter hides it or the main deck holds it. */
  const shown = (card: DeckCard | null) =>
    card !== null && apart.has(card) ? card : null;
  const leftovers = cardsOf("mainDeck").map((card): DeckCard => ({
    ...card,
    quantity: 1,
    zone: "main",
  }));
  return exportToText(
    shown(deck.commander),
    shown(deck.partner),
    [...leftovers, ...cardsOf("group", "sideboard")],
    shown(deck.companion)
  );
}
