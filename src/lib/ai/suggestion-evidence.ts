/**
 * The checked facts shown beside an AI suggestion: role, curve, colour fit,
 * legality in the deck's format and price, read from the card's Scryfall data.
 *
 * AI copilot context. Pure: the suggest route fetches the cards named by
 * `suggestionLookupNames` and hands them to `attachSuggestionEvidence`; no
 * network or database call happens here. The colour fit is the deck's
 * identity rule (`lib/deck/color-identity`): CR 903.5c, and a rulebreaker
 * commander's exceptions (CR 903.5e). Legality is Scryfall's and no exception
 * touches it (CR 113.6n). A name Scryfall answers no card has, a ban and a preview are told apart,
 * so the panel can name the rule that refuses a card (I-02 requirement 2.2, `suggestion-standing`).
 *
 * @module ai/suggestion-evidence
 */
import {
  commanderNameExceptions,
  isOutsideDeckIdentity,
  scryfallIdentityCard,
} from "@/lib/deck/color-identity";
import { formatStanding, isLegalInMainDeck } from "@/lib/deck/format-standing";
import {
  getFormatConfig,
  isDeckFormat,
  type DeckFormat,
} from "@/lib/deck/formats";
import type { PrintingSource } from "@/lib/printing/printing-source";
import {
  buildScryfallNameIndex,
  normalizeImportedName,
  scryfallCollectionLookupNames,
} from "@/lib/scryfall/name-index";
import { priceUsdOf } from "@/lib/scryfall/price";
import { isBasicLand } from "@/lib/scryfall/type-line";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { BudgetStanding } from "./card-budget";
import {
  formatLegalityProblem,
  type LegalityProblem,
} from "./commander-legality-problem";

/** What evidence needs from a suggestion: the model's card name, rationale and role. */
export interface SuggestionEvidenceInput {
  readonly name: string;
  readonly reason: string;
  readonly category: string;
}

/** What the colour identity rule reads of a deck. */
export interface DeckIdentityContext {
  readonly deckColors: readonly string[];
  /** The deck's stored format, which may have no such rule */
  readonly format: string;
  /**
   * The commander's and partner's names, for a rulebreaker's exceptions (CR 903.5e). Empty: the
   * deck has no commander to judge by. Absent: not said, and the colours alone are read.
   */
  readonly commandZoneNames?: readonly string[];
}

/** The deck a suggestion is checked against, and what Scryfall answered. */
export interface SuggestionEvidenceContext extends DeckIdentityContext {
  readonly averageCmc: number;
  /** The names Scryfall answered no card has; absent when it did not answer. */
  readonly notFoundNames?: readonly string[];
  /** Now, read as its UTC day; absent, a preview card reads as not legal. */
  readonly today?: Date;
}

/** Where a card's mana value sits against the deck's average mana value. */
export type CurvePosition = "below" | "near" | "above";

/**
 * A card's place on the deck's curve, as data: the panel words it in the
 * player's language and number format.
 */
export interface SuggestionCurve {
  readonly position: CurvePosition;
  /** The deck's average mana value, unrounded */
  readonly deckAverage: number;
}

/** Whether the deck's main deck may hold the card, and the format that says so. */
export interface FormatLegality {
  readonly format: DeckFormat;
  readonly legal: boolean;
}

/** The card found for a suggestion: its usual printing, and Scryfall's English name. */
export interface SuggestedCard {
  readonly id: string;
  readonly name: string;
}

/** What the browser adds once it knows which printing the player would get (I-57 slice 7). */
export interface SuggestionPricing {
  /** Why that printing is chosen; `legacy` for the card's usual one. */
  readonly source: PrintingSource;
  /** Null when the player set no limit per card, in US dollars. */
  readonly limit: {
    readonly maxPerCard: number;
    readonly standing: BudgetStanding;
  } | null;
}

/**
 * The facts streamed beside one suggestion. `null` means the fact is unknown
 * (no card, or Scryfall gave no value), never "false". `verified` is true only
 * when the card was found.
 */
export interface SuggestionEvidence {
  readonly role: string;
  readonly synergy: string;
  readonly manaValue: number | null;
  readonly curve: SuggestionCurve | null;
  readonly colorIdentity: readonly string[];
  readonly colorCompatible: boolean | null;
  readonly formatLegality: FormatLegality | null;
  /** Why the format does not take the card; absent when it does, or when that is not known. */
  readonly legalityProblem?: LegalityProblem;
  /** The usual printing's from the server; with `pricing`, the chosen printing's. */
  readonly priceUsd: number | null;
  readonly verified: boolean;
  /** True when Scryfall answered that no card has the name; absent when it did not answer. */
  readonly unknownName?: true;
  /** Absent when no card was found. */
  readonly card?: SuggestedCard;
  /** Absent from the server's answer. */
  readonly pricing?: SuggestionPricing;
}

/** How far from the deck average a mana value still counts as "near", either way. */
const NEAR_AVERAGE_MARGIN = 0.25;

function curvePosition(manaValue: number, deckAverage: number): CurvePosition {
  if (manaValue < deckAverage - NEAR_AVERAGE_MARGIN) return "below";
  if (manaValue > deckAverage + NEAR_AVERAGE_MARGIN) return "above";
  return "near";
}

/** The card's legality in the deck's format; null when Scryfall or this build does not know it. */
function formatLegalityOf(
  card: ScryfallCard,
  format: string
): FormatLegality | null {
  if (!isDeckFormat(format)) return null;
  const legal = isLegalInMainDeck(formatStanding(format, card.legalities));
  return legal === null ? null : { format, legal };
}

/**
 * Whether the deck's colour identity takes the card: CR 903.5c, and a rulebreaker commander's
 * exceptions (CR 903.5e).
 *
 * @returns null when the rule says nothing: a format without it, a deck without a commander, or a
 *   basic land under a colourless Brawl commander, whose one basic land type (CR 903.12e) is read
 *   off the deck's rows, not known here
 */
export function isInsideIdentity(
  card: ScryfallCard,
  { deckColors, format, commandZoneNames }: DeckIdentityContext
): boolean | null {
  if (!getFormatConfig(format).hasColorIdentity) return null;
  if (commandZoneNames?.length === 0) return null;
  if (
    format === "brawl" &&
    deckColors.length === 0 &&
    isBasicLand(card.type_line)
  ) {
    return null;
  }
  return !isOutsideDeckIdentity(
    {
      colors: new Set(deckColors),
      exceptions: commanderNameExceptions(commandZoneNames ?? []),
    },
    scryfallIdentityCard(card)
  );
}

/** The problem as a field of the evidence, left out when there is none. */
function legalityProblemField(
  card: ScryfallCard,
  { format, today }: SuggestionEvidenceContext
): Pick<SuggestionEvidence, "legalityProblem"> {
  if (!isDeckFormat(format)) return {};
  const problem = formatLegalityProblem(card, format, today);
  return problem === null ? {} : { legalityProblem: problem };
}

/** Whether Scryfall answered that no card has the name, under any of the names it was asked for. */
function isUnknownName(
  name: string,
  notFoundNames: readonly string[] = []
): boolean {
  const notFound = new Set(notFoundNames.map(normalizeImportedName));
  return scryfallCollectionLookupNames(name).every((asked) =>
    notFound.has(normalizeImportedName(asked))
  );
}

/**
 * The evidence for one suggested card.
 *
 * Without a card, it keeps the model's role and rationale and marks every
 * checked fact unknown and the evidence unverified, and says so when Scryfall answered that no card
 * has the name. The curve compares the
 * card's mana value (Scryfall's `cmc`, CR 202.3) with the deck average: it is
 * "near" within a quarter of a mana either way, the boundaries included.
 *
 * @param card - the card's Scryfall data; `undefined` when the lookup did not find it
 */
export function buildSuggestionEvidence(
  suggestion: SuggestionEvidenceInput,
  card: ScryfallCard | undefined,
  context: SuggestionEvidenceContext
): SuggestionEvidence {
  if (!card) {
    return {
      role: suggestion.category,
      synergy: suggestion.reason,
      manaValue: null,
      curve: null,
      colorIdentity: [],
      colorCompatible: null,
      formatLegality: null,
      priceUsd: null,
      verified: false,
      ...(isUnknownName(suggestion.name, context.notFoundNames) && {
        unknownName: true,
      }),
    };
  }

  return {
    role: suggestion.category,
    synergy: suggestion.reason,
    manaValue: card.cmc,
    curve: {
      position: curvePosition(card.cmc, context.averageCmc),
      deckAverage: context.averageCmc,
    },
    colorIdentity: card.color_identity,
    colorCompatible: isInsideIdentity(card, context),
    formatLegality: formatLegalityOf(card, context.format),
    ...legalityProblemField(card, context),
    priceUsd: priceUsdOf(card),
    verified: true,
    card: { id: card.id, name: card.name },
  };
}

/** What the card lookup needs from a suggestion: its name and its alternatives' names. */
export interface SuggestionLookupSubject {
  readonly name: string;
  readonly alternatives?: readonly { readonly name: string }[];
}

/**
 * The card names to look up for a set of suggestions: each suggestion, then
 * its alternatives, once per exact name, in the order the model gave them.
 *
 * A card in two parts is asked for by the names Scryfall's collection knows it under
 * (`scryfallCollectionLookupNames`): asked for whole, it would come back as a name no card has.
 * An empty list means there is nothing to look up.
 */
export function suggestionLookupNames(
  suggestions: readonly SuggestionLookupSubject[]
): string[] {
  const names = suggestions.flatMap((suggestion) => [
    suggestion.name,
    ...(suggestion.alternatives ?? []).map(({ name }) => name),
  ]);
  return [...new Set(names.flatMap(scryfallCollectionLookupNames))];
}

/** An alternative card before its evidence is attached. */
export interface EvidenceAlternativeInput {
  readonly name: string;
  readonly reason: string;
}

/** A value with the evidence `buildSuggestionEvidence` produced for it. */
export type WithEvidence<T> = T & { readonly evidence: SuggestionEvidence };

/** A suggestion, and each of its alternatives, with their evidence attached. */
export type EvidencedSuggestion<S, A> = Omit<S, "alternatives" | "evidence"> & {
  readonly evidence: SuggestionEvidence;
  readonly alternatives?: WithEvidence<A>[];
};

/**
 * Finds the card a model's name means among those Scryfall sent.
 *
 * @returns a lookup that ignores letter case, apostrophe style and spacing, and takes the front
 *   face's name for a card in two parts; when two cards share a name, the last one wins
 */
export function cardFinder(
  cards: readonly ScryfallCard[]
): (name: string) => ScryfallCard | undefined {
  const index = buildScryfallNameIndex(cards);
  return (name) => index.get(normalizeImportedName(name));
}

/**
 * Attaches evidence to every suggestion and to each of its alternatives.
 *
 * A card is matched by `cardFinder`, because the model's spelling of a name and
 * Scryfall's need not agree. A suggestion whose
 * card is missing from `cards` (a failed or partial lookup) gets unverified
 * evidence instead of being dropped. An alternative is judged in its parent
 * suggestion's role, since the model gives it no category of its own. Every
 * other field of the suggestion and its alternatives is kept as it was.
 *
 * @param cards - the Scryfall cards found for `suggestionLookupNames`; empty when the lookup failed
 */
export function attachSuggestionEvidence<
  S extends SuggestionEvidenceInput,
  A extends EvidenceAlternativeInput,
>(
  suggestions: readonly (S & { readonly alternatives?: readonly A[] })[],
  cards: readonly ScryfallCard[],
  context: SuggestionEvidenceContext
): EvidencedSuggestion<S, A>[] {
  const cardNamed = cardFinder(cards);

  return suggestions.map((suggestion) => ({
    ...suggestion,
    evidence: buildSuggestionEvidence(
      suggestion,
      cardNamed(suggestion.name),
      context
    ),
    alternatives: suggestion.alternatives?.map((alternative) => ({
      ...alternative,
      evidence: buildSuggestionEvidence(
        { ...alternative, category: suggestion.category },
        cardNamed(alternative.name),
        context
      ),
    })),
  }));
}
