/**
 * The figures of one list of a deck, the main build or another: its bracket estimate, its legality
 * and its price (I-55 6.1 to 6.5).
 *
 * Deck building, pure: the browser and the server read a build with it. It holds no rule of its
 * own. The estimate is `explainBracket`, the verdict `judgeDeckLegality` with `reportDeckProblems`,
 * the price `scryfallTotals`: those of the main build, on the cards the list plays.
 *
 * Not responsible for: resolving a build (`build-view.ts`) or reading the combos and the printings.
 *
 * @module deck/builds/build-figures
 */
import { BRACKET_LEVELS, type BracketLevel } from "@/lib/constants/brackets";
import type { BracketAssessment } from "@/lib/deck/bracket-assessment";
import {
  commandSlotOf,
  type CommandSlot,
} from "@/lib/deck/bulk-edit-command-zone";
import { explainBracket, type ComboData } from "@/lib/deck/explain-bracket";
import { isDeckFormat, type DeckFormat } from "@/lib/deck/formats";
import { judgeDeckLegality, type LegalityDeckCard } from "@/lib/deck/legality";
import {
  reportDeckProblems,
  type DeckLegalityCheck,
  type DeckProblemReport,
} from "@/lib/deck/legality-report";
import { playedDeckCards } from "@/lib/deck/played-deck-cards";
import type { GroupPrice } from "@/lib/deck/price-breakdown";
import { scryfallTotals } from "@/lib/deck/scryfall-totals";
import { computeDeckStats } from "@/lib/deck/stats";
import { createEmptyDeck } from "@/lib/deck/store-factories";
import type { Deck, DeckCard, ListedBuilds } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { withCurrentCommanderStatus } from "@/modules/format-rules";
import { deckCardOf } from "./build-deck";
import type { BuildCard, BuildChangeWithCard } from "./build-rows";
import { buildView, cardsOfView } from "./build-view";

/**
 * The deck a list plays: its command zone and its main deck. The sideboard and Considering are left
 * out, so that they count towards no figure (I-55 6.3). Each card has its Game Changer and banned
 * status of today, as an opened deck does.
 *
 * @param cards - every card of the list
 */
export function playedDeckOf(
  cards: readonly BuildCard[],
  format: DeckFormat
): Deck {
  const played = withCurrentCommanderStatus({
    format,
    cards: cards.filter(
      (card) => commandSlotOf(card) !== null || card.zone === "main"
    ),
  }).cards;
  const inSlot = (slot: CommandSlot): DeckCard | null => {
    const card = played.find((row) => commandSlotOf(row) === slot);
    return card ? deckCardOf(card, slot) : null;
  };
  return {
    ...createEmptyDeck("", "", format),
    commander: inSlot("commander"),
    partner: inSlot("partner"),
    companion: inSlot("companion"),
    cards: played
      .filter((row) => commandSlotOf(row) === null)
      .map((row, index) => deckCardOf(row, `${row.name}/${index}`)),
  };
}

/** @returns the estimate and what it rests on, null in a format without brackets */
export const assessmentOf = (
  deck: Deck,
  comboData: ComboData
): BracketAssessment | null =>
  explainBracket({ deck, stats: computeDeckStats(deck), comboData });

/** @returns the estimate without the combos, null in a format without brackets */
export const bracketEstimate = (deck: Deck): BracketLevel | null =>
  assessmentOf(deck, { kind: "notLookedUp" })?.estimate ?? null;

/** Every card the legality of a played deck is judged on. */
export function judgedCards({
  commander,
  partner,
  companion,
  cards,
}: Deck): readonly DeckCard[] {
  const commandZone = [commander, partner, companion].filter(
    (card) => card !== null
  );
  return [...commandZone, ...cards];
}

/**
 * The verdict on a played deck, from Scryfall's data on its printings.
 *
 * @param printings - what Scryfall returned; a card without one is not called legal
 * @param readAt - when it did
 */
export function checkedLegality(
  deck: Deck,
  printings: readonly ScryfallCard[],
  readAt: Date
): DeckLegalityCheck {
  const rows = judgedCards(deck).map((card): LegalityDeckCard => ({
    // Scryfall writes ids in lower case; a stored id may hold capitals.
    scryfallId: (card.scryfallId ?? "").toLowerCase(),
    name: card.name,
    quantity: card.quantity,
    zone: "main",
    isCommander: card === deck.commander,
    isPartner: card === deck.partner,
  }));
  if (rows.length === 0) return { status: "off" };
  return {
    status: "checked",
    verdict: judgeDeckLegality({
      format: deck.format,
      cards: rows,
      scryfallCards: printings,
      fetchedAt: readAt,
    }),
  };
}

/** Every problem of a played deck, split between the verdict and the alert as the main build's are. */
export const problemsOf = (
  deck: Deck,
  check: DeckLegalityCheck
): DeckProblemReport =>
  reportDeckProblems({
    check,
    local: computeDeckStats(deck),
    heldNames: new Set(judgedCards(deck).map(({ name }) => name)),
  });

/** A list's legality in a few words. */
export type LegalityMark =
  | { readonly kind: "legal" }
  | { readonly kind: "illegal"; readonly count: number }
  /** Nothing is wrong with the rest, but these cards could not be checked. */
  | { readonly kind: "unverified"; readonly count: number }
  | { readonly kind: "checking" }
  | { readonly kind: "notRun" }
  /** The list has no card. */
  | { readonly kind: "empty" }
  | { readonly kind: "unsupported" };

/** @returns the mark; a check that gave no verdict never reads as legal */
export function legalityMarkOf(
  check: DeckLegalityCheck,
  { illegalCards, alert }: DeckProblemReport
): LegalityMark {
  const wrong = new Set([
    ...illegalCards.flatMap(({ violation, outsideIdentity, brokenRules }) =>
      violation.reason === "unverified" &&
      !outsideIdentity &&
      brokenRules.length === 0
        ? []
        : [violation.name]
    ),
    ...alert.bannedCards,
    ...alert.colorIdentityViolations,
    ...alert.commanderRuleIssues.map(({ cardName }) => cardName),
  ]);
  if (wrong.size > 0) return { kind: "illegal", count: wrong.size };
  switch (check.status) {
    case "off":
      return { kind: "empty" };
    case "checking":
      return { kind: "checking" };
    case "failed":
      return { kind: "notRun" };
    case "checked":
      if (check.verdict.kind !== "checked") return { kind: "unsupported" };
      return illegalCards.length > 0
        ? { kind: "unverified", count: illegalCards.length }
        : { kind: "legal" };
    default: {
      const unknown: never = check;
      return unknown;
    }
  }
}

/** What a played deck is worth in dollars, by Scryfall's amounts for its printings. */
export const priceOf = (
  deck: Deck,
  printings: readonly ScryfallCard[]
): GroupPrice => scryfallTotals(playedDeckCards(deck), printings).usd;

/** The amount of the cards that have a price, null when none has. */
export function knownAmount(price: GroupPrice): number | null {
  switch (price.kind) {
    case "priced":
      return price.subtotal;
    case "partial":
      return price.knownSubtotal;
    case "unpriced":
      return null;
    default: {
      const unknown: never = price;
      return unknown;
    }
  }
}

/** @returns what the second list costs more than the first, null when one has no price at all */
export function priceChange(
  before: GroupPrice,
  after: GroupPrice
): number | null {
  const [from, to] = [knownAmount(before), knownAmount(after)];
  return from === null || to === null
    ? null
    : Math.round((to - from) * 100) / 100;
}

/** A deck's lists, to sum up in the deck list. */
export interface DeckLists {
  readonly main: {
    readonly format: string;
    readonly cards: readonly BuildCard[];
  };
  readonly builds: readonly {
    readonly changes: readonly BuildChangeWithCard[];
  }[];
}

/**
 * A deck's builds as the deck list shows them (I-55 6.5): how many there are, the main build
 * included, and the lowest and the highest estimate, combos not looked up.
 */
export function listedBuildsOf({ main, builds }: DeckLists): ListedBuilds {
  const { format, cards } = main;
  const count = builds.length + 1;
  if (!isDeckFormat(format)) return { count, brackets: null };
  const lists = [
    cards,
    ...builds.map(({ changes }) =>
      cardsOfView(buildView({ main: cards, changes }))
    ),
  ];
  const estimates = new Set(
    lists.map((list) => bracketEstimate(playedDeckOf(list, format)))
  );
  const lowest = BRACKET_LEVELS.find((level) => estimates.has(level));
  const highest = BRACKET_LEVELS.findLast((level) => estimates.has(level));
  return {
    count,
    brackets: lowest && highest ? { lowest, highest } : null,
  };
}
