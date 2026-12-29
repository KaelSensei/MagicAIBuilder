/**
 * Whether a card the AI suggests can be added to the deck as it now stands, and every rule that
 * refuses it (I-02 slice 4, requirement 2.2).
 *
 * AI copilot, pure, loaded with the suggestions panel. The verdict is the site's own: the facts
 * come from the suggest route's evidence, the copy limit from the rule the editor adds a card by,
 * and nothing asks the model. The deck may change after the answer, so what depends on it is read
 * again here. A price over the player's limit and a Game Changer refuse nothing: they are advice.
 * Not responsible for: the facts (`suggestion-evidence`), or a rule's words (`use-refusal-text`).
 *
 * @module ai/suggestion-standing
 */
import { oracleNameKey } from "@/lib/collection/owned-oracle-names";
import {
  commandZoneExceptions,
  isCardOutsideColorIdentity,
} from "@/lib/deck/color-identity";
import { copiesCountedFor, isCountedZone } from "@/lib/deck/counted-copies";
import { getFormatConfig } from "@/lib/deck/formats";
import { deckCopyLimit } from "@/lib/deck/multiples";
import type { Deck } from "@/lib/deck/types";
import type { SuggestionEvidence } from "./suggestion-evidence";
import {
  getSuggestionLegality,
  type LegalityFailure,
  type SuggestionLegality,
} from "./suggestion-review";
import type { CardSuggestion } from "./suggestion-types";

/** What a suggested card is judged against. */
export type JudgingDeck = Pick<
  Deck,
  "format" | "commander" | "partner" | "cards"
>;

/** A suggestion or an alternative, as far as its standing goes. */
export interface SuggestedName {
  /** The name as the model wrote it. */
  readonly name: string;
  readonly evidence?: SuggestionEvidence;
}

/**
 * Whether the card fits the colours the deck has now (CR 903.5c). A rulebreaker's exceptions
 * (CR 903.5e) read the whole card, which only the server has, so under one its word stands.
 */
function fitsColoursNow(
  { colorCompatible, colorIdentity }: SuggestionEvidence,
  deck: JudgingDeck
): boolean | null {
  if (colorCompatible === null || deck.commander === null) return null;
  if (!getFormatConfig(deck.format).hasColorIdentity) return null;
  if (commandZoneExceptions(deck).length > 0) return colorCompatible;
  const colours = new Set([
    ...deck.commander.colorIdentity,
    ...(deck.partner?.colorIdentity ?? []),
  ]);
  return !isCardOutsideColorIdentity(colours, { colorIdentity });
}

/**
 * The evidence as it reads for the deck now: its colours follow a new commander, and a legality
 * read in a format the deck has left is no longer known.
 */
export function evidenceForDeck(
  evidence: SuggestionEvidence,
  deck: JudgingDeck
): SuggestionEvidence {
  const colorCompatible = fitsColoursNow(evidence, deck);
  if (evidence.formatLegality?.format === deck.format) {
    return { ...evidence, colorCompatible };
  }
  const { legalityProblem: _leftFormat, ...rest } = evidence;
  return { ...rest, colorCompatible, formatLegality: null };
}

/** The rule against one more copy of the card in the deck, by the count `addCard` makes. */
function copyRefusals(
  { name, evidence }: SuggestedName,
  deck: JudgingDeck
): readonly LegalityFailure[] {
  const key = oracleNameKey(evidence?.card?.name ?? name);
  const isSameCard = (card: { readonly name: string } | null) =>
    card !== null && oracleNameKey(card.name) === key;
  if (isSameCard(deck.commander) || isSameCard(deck.partner)) {
    return [{ kind: "commandZone" }];
  }
  const row = deck.cards.find(
    (card) => isCountedZone(card.zone) && isSameCard(card)
  );
  if (!row) return [];
  // CR 903.5b: one copy in a singleton deck; more for a basic land or when the card says so.
  const limit = deckCopyLimit(row, {
    format: deck.format,
    exceptions: commandZoneExceptions(deck),
  });
  return copiesCountedFor(deck, row.name, "main") >= limit
    ? [{ kind: "copyLimit", limit }]
    : [];
}

/**
 * Judges one suggested card.
 *
 * @param card - its evidence as the server sent it
 * @param deck - the deck on screen; null when it is not known, and then the answer alone is read
 * @returns `blocked` with every rule that refuses it; `unverified`, never refused for that, when
 *   the card could not be checked
 */
export function cardStanding(
  card: SuggestedName,
  deck: JudgingDeck | null
): SuggestionLegality {
  if (deck === null) return getSuggestionLegality(card.evidence);
  const legality = getSuggestionLegality(
    card.evidence && evidenceForDeck(card.evidence, deck)
  );
  const reasons = [...legality.reasons, ...copyRefusals(card, deck)];
  return reasons.length > 0 ? { status: "blocked", reasons } : legality;
}

/** An answer's suggestions, read for the deck as it now stands. */
export interface JudgedSuggestions {
  /** Those that can be added, with their evidence brought up to date, in the model's order. */
  readonly offered: readonly CardSuggestion[];
  /** Those a rule refuses, in the model's order. */
  readonly refused: readonly CardSuggestion[];
  /**
   * Every card that can be added, by the name the model gave it: suggestions, and alternatives,
   * those of a refused suggestion included.
   */
  readonly addable: ReadonlyMap<string, SuggestedName>;
}

/**
 * Tells the suggestions that can be added from those the rules refuse.
 *
 * @param deck - the deck on screen; null when it is not known, and then the answer alone is read
 */
export function judgeSuggestions(
  suggestions: readonly CardSuggestion[],
  deck: JudgingDeck | null
): JudgedSuggestions {
  const upToDate = <Card extends SuggestedName>(card: Card): Card =>
    deck && card.evidence
      ? { ...card, evidence: evidenceForDeck(card.evidence, deck) }
      : card;
  const isRefused = (card: SuggestedName) =>
    cardStanding(card, deck).status === "blocked";

  const offered: CardSuggestion[] = [];
  const refused: CardSuggestion[] = [];
  const addable = new Map<string, SuggestedName>();
  for (const suggestion of suggestions) {
    const { alternatives } = suggestion;
    const current = {
      ...upToDate(suggestion),
      ...(alternatives && { alternatives: alternatives.map(upToDate) }),
    };
    (isRefused(suggestion) ? refused : offered).push(current);
    for (const { name, evidence } of [
      current,
      ...(current.alternatives ?? []),
    ]) {
      if (!isRefused({ name, evidence })) addable.set(name, { name, evidence });
    }
  }
  return { offered, refused, addable };
}
