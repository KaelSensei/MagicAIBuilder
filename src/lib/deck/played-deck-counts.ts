/**
 * The counts of the deck you play: its cards, its lands, its roles, its Game Changers and the mana
 * symbols it asks for. Every count is in copies, so a row of twenty Islands counts for twenty.
 *
 * Deck analysis, pure. `computeDeckStats` (`stats.ts`) puts them in the builder's statistics and
 * `sharedDeckCounts` (`shared-deck-counts.ts`) on the share link's page, so a deck shows the same
 * numbers in both places. Apart from `stats.ts` so the shared page does not load the themes, the
 * format measures and the rules checks with them.
 * Not responsible for: which rows are played (`played-deck-cards.ts`), the mana curve
 * (`curve-breakdown.ts`) or the average (`average-mana-value.ts`).
 *
 * @module deck/played-deck-counts
 */
import { extractColorPips } from "@/lib/mana/parse";
import type { DeckStats } from "./analysis-types";
import { landShapeOf } from "./land-shape";
import type { CardCategory, DeckCard } from "./types";

/** The part of the builder's statistics that is a plain count of the played cards. */
export type PlayedDeckCounts = Readonly<
  Pick<
    DeckStats,
    | "totalCards"
    | "lands"
    | "creatures"
    | "ramp"
    | "draw"
    | "removal"
    | "boardWipes"
    | "gameChangersCount"
    | "colorDistribution"
  >
>;

/**
 * Adds up the copies of the rows that pass a test.
 *
 * @param cards - the rows to count
 * @param counts - whether a row's copies count
 */
export function copiesWhere(
  cards: readonly DeckCard[],
  counts: (card: DeckCard) => boolean
): number {
  return cards
    .filter(counts)
    .reduce((copies, card) => copies + card.quantity, 0);
}

/**
 * What one copy of a card adds to the colour bar: its mana symbols, half each for a two-colour
 * hybrid. A card without a mana cost adds one per colour of its identity instead, colourless
 * ("C") left out.
 */
function colourWeightsOf(card: DeckCard): Readonly<Record<string, number>> {
  if (card.manaCost) return extractColorPips(card.manaCost);
  return Object.fromEntries(
    card.colorIdentity.filter((colour) => colour !== "C").map((c) => [c, 1])
  );
}

/** The colour bar's figures over every copy; cards filed as lands ask for no mana. */
function colourDistributionOf(
  cards: readonly DeckCard[]
): Record<string, number> {
  const distribution: Record<string, number> = {};
  for (const card of cards) {
    if (card.category === "land") continue;
    for (const [colour, weight] of Object.entries(colourWeightsOf(card))) {
      distribution[colour] =
        (distribution[colour] ?? 0) + weight * card.quantity;
    }
  }
  return distribution;
}

/**
 * Counts the deck you play.
 *
 * Lands are read off the card type (`landShapeOf`, I-58 requirement 2.7), not the category the
 * player filed the card under; the roles are read off the category.
 *
 * @param played - the commander, the partner and the main-deck rows, from `playedDeckCards`: the
 *   zones are not read again here
 */
export function countPlayedCards(
  played: readonly DeckCard[]
): PlayedDeckCounts {
  const filedAs = (category: CardCategory) =>
    copiesWhere(played, (card) => card.category === category);

  return {
    totalCards: copiesWhere(played, () => true),
    lands: copiesWhere(played, (card) => landShapeOf(card).kind === "land"),
    creatures: filedAs("creature"),
    ramp: filedAs("ramp"),
    draw: filedAs("draw"),
    removal: filedAs("removal"),
    boardWipes: filedAs("boardWipe"),
    gameChangersCount: copiesWhere(played, (card) => card.isGameChanger),
    colorDistribution: colourDistributionOf(played),
  };
}
