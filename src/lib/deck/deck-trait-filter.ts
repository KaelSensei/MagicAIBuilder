/**
 * The trait filter of the deck library page (`/decks`): which decks stay
 * listed for a colour identity and for brackets, read from the decks
 * themselves rather than from the cards they hold (I-01, the library filter
 * line of `docs/product/specs/i01-deck-editor-workflow.md`).
 *
 * Deck-building context, pure and browser-safe. The colour identity filter is
 * I-75's (`lib/community/deck-search-query.ts`), so "exactly", "within" and
 * "including" mean the same in the library and in the public deck search.
 * Not responsible for: the cards a deck runs (`library-card-filter.ts`), or
 * the folder, the name search and the sort (`deck-listing.ts`).
 *
 * @module deck/deck-trait-filter
 */
import type {
  ColorIdentityFilter,
  DeckSearchColor,
} from "@/lib/community/deck-search-query";
import type { BracketLevel } from "@/lib/constants/brackets";
import { libraryBracket } from "@/lib/deck/library-bracket";
import type { Deck } from "@/lib/deck/types";
import { FIVE_COLORS } from "@/lib/mana/colors";

/** The traits the library is narrowed to; every trait that is set must hold. */
export interface DeckTraitFilter {
  /** `null` lists every colour identity. */
  readonly colorIdentity: ColorIdentityFilter | null;
  /** A deck passes in any of these brackets; empty lists every bracket. */
  readonly brackets: readonly BracketLevel[];
}

/** The filter of a library narrowed to no trait. */
export const NO_TRAIT_FILTER: DeckTraitFilter = {
  colorIdentity: null,
  brackets: [],
};

/**
 * How many conditions the filter sets, for the count on the Filter button: the
 * colours chosen are one condition together, and so are the brackets.
 *
 * @param filter - the library's trait filter
 */
export function traitConditionCount({
  colorIdentity,
  brackets,
}: DeckTraitFilter): number {
  return Number(colorIdentity !== null) + Number(brackets.length > 0);
}

/**
 * Keeps the decks that have every trait asked for.
 *
 * @param decks - the decks the library lists
 * @param filter - the traits the player chose
 * @returns the decks that pass, in the same order
 */
export function filterDecksByTraits(
  decks: readonly Deck[],
  filter: DeckTraitFilter
): readonly Deck[] {
  return decks.filter(
    (deck) =>
      hasIdentity(deck, filter.colorIdentity) &&
      isInBrackets(deck, filter.brackets)
  );
}

/** Whether the deck's colour identity passes; any deck does without a filter. */
function hasIdentity(deck: Deck, filter: ColorIdentityFilter | null): boolean {
  if (filter === null) return true;
  const identity = deckIdentity(deck);
  return identity !== null && matchesIdentity(identity, filter);
}

/**
 * Whether the deck is in one of the brackets; any deck is when none is chosen.
 * The bracket is the one the deck's card shows and the sort reads: set by
 * hand, else the target.
 */
function isInBrackets(deck: Deck, brackets: readonly BracketLevel[]): boolean {
  if (brackets.length === 0) return true;
  const bracket = libraryBracket(deck);
  return bracket !== null && brackets.includes(bracket.level);
}

/**
 * The deck's colour identity in WUBRG order: the colours of its commander
 * (CR 903.4), or of both commanders together (CR 702.124c). `null` without a
 * commander: an unknown identity, where an empty one is colourless.
 */
function deckIdentity(deck: Deck): readonly DeckSearchColor[] | null {
  if (deck.commander === null) return null;
  const colors = new Set([
    ...deck.commander.colorIdentity,
    ...(deck.partner?.colorIdentity ?? []),
  ]);
  return FIVE_COLORS.filter((color) => colors.has(color));
}

function matchesIdentity(
  identity: readonly DeckSearchColor[],
  { match, colors }: ColorIdentityFilter
): boolean {
  const isWithin = identity.every((color) => colors.includes(color));
  switch (match) {
    case "exactly":
      return isWithin && identity.length === colors.length;
    case "within":
      return isWithin;
    case "including":
      return colors.every((color) => identity.includes(color));
    default: {
      const unreachable: never = match;
      return unreachable;
    }
  }
}

/**
 * The colour identity filter after a press on one of the five colours.
 *
 * @param filter - the filter before the press; `null` when no colour is chosen
 * @param color - the colour pressed
 * @returns the filter after it: `null` once the last colour is taken out, since
 *   a filter with no colour asks for colourless decks
 */
export function withColorToggled(
  filter: ColorIdentityFilter | null,
  color: DeckSearchColor
): ColorIdentityFilter | null {
  const chosen = new Set(filter?.colors);
  if (!chosen.delete(color)) chosen.add(color);
  if (chosen.size === 0) return null;
  return {
    match: filter?.match ?? "exactly",
    colors: FIVE_COLORS.filter((listed) => chosen.has(listed)),
  };
}

/**
 * The colour identity filter after a press on "Colorless". Colourless is the
 * absence of colour (CR 105.2c), so it never joins a list of colours, and the
 * match is exact: every identity includes no colour.
 *
 * @param filter - the filter before the press; `null` when no colour is chosen
 * @returns the filter after it
 */
export function withColorlessToggled(
  filter: ColorIdentityFilter | null
): ColorIdentityFilter | null {
  if (filter?.colors.length === 0) return null;
  return { match: "exactly", colors: [] };
}

/**
 * The chosen brackets after a press on one of them.
 *
 * @param brackets - the brackets chosen before the press
 * @param level - the bracket pressed
 * @returns the brackets chosen after it
 */
export function withBracketToggled(
  brackets: readonly BracketLevel[],
  level: BracketLevel
): readonly BracketLevel[] {
  return brackets.includes(level)
    ? brackets.filter((chosen) => chosen !== level)
    : [...brackets, level];
}
