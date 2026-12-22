// Deck statistics computation
import type { Deck, DeckCard } from "./types";
import { playedDeckCards } from "./played-deck-cards";
import { averageManaValue } from "./average-mana-value";
import type { DeckStats } from "./analysis-types";
import { detectThemes } from "./themes";
import { getColorIdentityViolations } from "./color-identity";
import { getCommanderRuleIssues } from "./commander-rules-check";
import { buildFormatStats } from "./format-stats";
import { buildManaAlignment } from "./mana-alignment";
import { buildTurnOnePlayability } from "./turn-one";
import { compareByNameThenId, type NamedCardRow } from "./card-name-order";
import { landShapeOf } from "./land-shape";
import { copiesWhere, countPlayedCards } from "./played-deck-counts";

function buildManaCurve(
  nonLandCards: readonly DeckCard[]
): Record<number, number> {
  const manaCurve: Record<number, number> = {};
  for (const card of nonLandCards) {
    const cmc = Math.min(card.cmc, 7);
    manaCurve[cmc] = (manaCurve[cmc] ?? 0) + card.quantity;
  }
  return manaCurve;
}

/**
 * The names of the given rows by name, then id, so a warning list reads the
 * same whatever order the deck's rows arrive in (I-03 slice 5). The banned
 * list keys the builder's dismissed alert: a reorder must not re-open it.
 */
function namesByNameThenId(cards: readonly DeckCard[]): string[] {
  return cards
    .map((card): NamedCardRow => ({ name: card.name, cardId: card.id }))
    .toSorted(compareByNameThenId)
    .map((row) => row.name);
}

/** Compute comprehensive deck statistics (maybeboard cards are excluded) */
export function computeDeckStats(deck: Deck): DeckStats {
  const mainCards = deck.cards.filter((c) => c.zone === "main");
  const allCards = playedDeckCards(deck);
  const nonLandCards = allCards.filter((c) => c.category !== "land");

  const manaCurve = buildManaCurve(nonLandCards);

  // The deck's rows, without the command zone: the shared deck view reads the same rule.
  const roundedAvgCmc = averageManaValue(deck.cards);

  // Game Changers
  const gcCards = allCards.filter((c) => c.isGameChanger);
  const gameChangersList = namesByNameThenId(gcCards);

  // Price
  const totalPrice = allCards.reduce(
    (sum, c) => sum + (c.price ?? 0) * c.quantity,
    0
  );
  const budget = deck.budget;
  const overBudgetCards =
    budget === null || budget === undefined
      ? []
      : namesByNameThenId(allCards.filter((c) => (c.price ?? 0) > budget));

  // Banned cards
  const bannedCards = namesByNameThenId(allCards.filter((c) => c.isBanned));

  const colorIdentityViolations = getColorIdentityViolations(deck).map((v) => v.cardName);

  // Theme detection (on all non-land cards)
  const themes = detectThemes(allCards.filter((c) => c.category !== "land"));

  const flexibleLands = copiesWhere(
    allCards,
    (card) => landShapeOf(card).kind === "spell-that-can-be-a-land"
  );

  return {
    ...countPlayedCards(allCards),
    formatStats: buildFormatStats(deck.format, allCards, roundedAvgCmc),
    manaAlignment: buildManaAlignment(allCards),
    // Library only: the commander is cast from the command zone, never drawn.
    turnOnePlayability: buildTurnOnePlayability(mainCards),
    avgCmc: roundedAvgCmc,
    manaCurve,
    gameChangersList,
    totalPrice: Math.round(totalPrice * 100) / 100,
    overBudgetCards,
    bannedCards,
    colorIdentityViolations,
    commanderRuleIssues: getCommanderRuleIssues(deck),
    themes,
    flexibleLands,
  };
}
