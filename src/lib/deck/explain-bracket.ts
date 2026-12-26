/**
 * The bracket estimate of a Commander deck list, with every step that
 * reaches it: the official floors, the heuristic terms, the cards behind each
 * count and who placed them, the badge on each count, and what a list cannot
 * show (I-77 slice 1, `docs/product/specs/i77-a-bracket-estimate-players-can-audit.md`).
 *
 * The estimate is the higher of two readings:
 * - the floor: the lowest official bracket whose rules admit the deck's Game
 *   Changers, Permanent Fast Mana, two-card combos and mass land denial
 *   (Wizards' bracket text of 2026-12-14, `BRACKET_RULES_SOURCE`), taken from
 *   the floor rows the audit prints (`estimateFloorOf`);
 * - the heuristic: the mean of five product terms (`bracket-terms.ts`), never
 *   above Bracket 4.
 *
 * Extra turns get their own floor row, which sets nothing: a list cannot show
 * the intent to take several.
 *
 * Brackets are Wizards' format guideline, not Comprehensive Rules. Pure: no
 * clock, no network, no store. Not responsible for wording the audit (slice
 * 2) or the path to a lower bracket (slice 4).
 *
 * @module deck/explain-bracket
 */
import {
  BRACKET_LEVELS,
  BRACKET_RULES_SOURCE,
  BRACKET_RULES_VERSION,
  GAME_CHANGERS_LIST_SOURCE,
  parseBracketLevel,
  type BracketLevel,
  type BracketRestriction,
} from "@/lib/constants/brackets";
import { isTwoCardInfiniteCombo, type Combo } from "@/modules/combos";
import type { DeckStats } from "./analysis-types";
import {
  BRACKET_BLIND_SPOTS,
  BRACKET_METHOD_VERSION,
  type BracketAssessment,
  type BracketFloorRow,
  type BracketTerm,
  type BracketTermKey,
  type ComboSource,
  type HeuristicPart,
  type TermMeasure,
} from "./bracket-assessment";
import { ESTIMATED_COUNT_RULES } from "./bracket-count-rules";
import {
  minimumBracket,
  permanentFastManaIn,
  restrictionFloor,
  type CountedRestriction,
} from "./bracket-floor";
import {
  extraTurnCards,
  massLandDenialCards,
} from "./bracket-restriction-cards";
import { BOARD_WIPE_WEIGHT, scoreBracketTerms } from "./bracket-terms";
import { getFormatConfig } from "./formats";
import { playedDeckCards } from "./played-deck-cards";
import { sortedUniqueNames } from "./sorted-unique-names";
import type { Deck } from "./types";

/**
 * The highest bracket the heuristic terms can read (I-77 1.3). Only an
 * official floor puts a list at Bracket 5.
 */
export const HEURISTIC_CEILING = 4;

/**
 * Below this many cards the heuristic reads noise, so only the floors set the
 * estimate (I-77 2.6, the cut Nerd Leagues uses).
 */
export const HEURISTIC_MINIMUM_CARDS = 60;

/**
 * The floor rows that set the estimate (method version 2). Extra turns are
 * shown for the record.
 */
const ESTIMATE_FLOORS: readonly BracketRestriction[] = [
  "gameChangers",
  "permanentFastMana",
  "twoCardCombos",
  "massLandDenial",
];

/**
 * The combos a deck holds as Commander Spellbook found them, with the fetch
 * date when the caller knows it, `pending` while the lookup has not answered,
 * `unavailable` when it failed, or `notLookedUp` when it never ran: the
 * builder looks a list up only from `COMBO_LOOKUP_MINIMUM_NAMES` names, and a
 * list it never asked about holds no known combo, not zero combos (I-77 4.3).
 */
export type ComboData =
  | {
      readonly kind: "found";
      readonly combos: readonly Combo[];
      readonly fetchedAt: string | null;
    }
  | { readonly kind: "pending" }
  | { readonly kind: "unavailable" }
  | { readonly kind: "notLookedUp" };

/** What `explainBracket` reads: the deck, its stats and its combo data. */
export interface BracketAssessmentInput {
  readonly deck: Deck;
  /** The stats `computeDeckStats` gives `deck`; every term count comes from them. */
  readonly stats: DeckStats;
  readonly comboData: ComboData;
}

function ruleRef(rule: BracketRestriction): string {
  return `${BRACKET_RULES_VERSION}#${rule}`;
}

/** Game Changers come from Wizards' dated list, through Scryfall: exact (I-77 3.1). */
function gameChangerRow(stats: DeckStats): BracketFloorRow {
  const count = stats.gameChangersCount;
  return {
    status: "checked",
    rule: "gameChangers",
    count,
    certainty: "exact",
    cards: sortedUniqueNames(stats.gameChangersList),
    floor: minimumBracket({ gameChangers: count, twoCardCombos: 0 }),
    ruleRef: ruleRef("gameChangers"),
  };
}

function permanentFastManaRow(stats: DeckStats): BracketFloorRow {
  const cards = sortedUniqueNames(permanentFastManaIn(stats.gameChangersList));
  return {
    status: "checked",
    rule: "permanentFastMana",
    count: cards.length,
    certainty: "exact",
    cards,
    floor: minimumBracket({
      gameChangers: 0,
      permanentFastMana: cards.length,
      twoCardCombos: 0,
    }),
    ruleRef: ruleRef("permanentFastMana"),
  };
}

/** Each combo's cards in name order; the combos of the same cards once, in name order too. */
function comboPairs(combos: readonly Combo[]): readonly (readonly string[])[] {
  const pairs = new Map(
    combos.map(({ cards }) => {
      const pair = sortedUniqueNames(cards);
      return [pair.join(), pair] as const;
    })
  );
  return sortedUniqueNames(pairs.keys()).flatMap((key) => {
    const pair = pairs.get(key);
    return pair ? [pair] : [];
  });
}

/**
 * The combos come from Spellbook, but which of them are "infinite" and
 * "two-card" is our reading of them, so the count is estimated (I-77 3.1).
 */
function twoCardComboRow(twoCardCombos: readonly Combo[]): BracketFloorRow {
  const combos = comboPairs(twoCardCombos);
  return {
    status: "checked",
    rule: "twoCardCombos",
    count: combos.length,
    certainty: "estimated",
    combos,
    floor: minimumBracket({
      gameChangers: 0,
      twoCardCombos: combos.length,
    }),
    ruleRef: ruleRef("twoCardCombos"),
  };
}

/**
 * Mass land denial and extra turns are read by our Oracle-text rules, so the
 * count is estimated (I-77 3.1).
 */
function countedRestrictionRow(
  rule: CountedRestriction,
  restrictionCards: readonly string[]
): BracketFloorRow {
  return {
    status: "checked",
    rule,
    count: restrictionCards.length,
    certainty: "estimated",
    cards: restrictionCards,
    floor: restrictionFloor(rule, restrictionCards.length),
    ruleRef: ruleRef(rule),
  };
}

/** The combo lookup states that leave the two-card-combo floor unchecked. */
export type UnansweredComboKind = Exclude<ComboData["kind"], "found">;

/** Why a floor row was not checked. */
export type NotCheckedReason = Extract<
  BracketFloorRow,
  { status: "notChecked" }
>["reason"];

/** The reason each unanswered combo lookup state gives the two-card-combo floor. */
const NOT_CHECKED_COMBO_REASON = {
  pending: "comboLookupPending",
  unavailable: "comboDataUnavailable",
  notLookedUp: "comboLookupSkipped",
} as const satisfies Readonly<Record<UnansweredComboKind, NotCheckedReason>>;

/**
 * The reason an unanswered combo lookup gives the two-card-combo floor: it
 * has not answered yet, it failed, or it never ran on a list too short to be
 * looked up (I-77 4.3).
 *
 * @param kind - the combo data's kind, any but `found`
 * @returns the reason the floor row, and every surface that words it, gives
 */
export function notCheckedComboReason(
  kind: UnansweredComboKind
): NotCheckedReason {
  return NOT_CHECKED_COMBO_REASON[kind];
}

/**
 * The two-card-combo row while combo data is missing: the lookup has not
 * answered yet, it failed, or it never ran (I-77 4.3).
 */
function comboNotCheckedRow(
  comboData: Exclude<ComboData, { kind: "found" }>
): BracketFloorRow {
  return {
    status: "notChecked",
    rule: "twoCardCombos",
    reason: notCheckedComboReason(comboData.kind),
    ruleRef: ruleRef("twoCardCombos"),
  };
}

function twoCardCombosIn(comboData: ComboData): readonly Combo[] {
  return comboData.kind === "found"
    ? comboData.combos.filter(isTwoCardInfiniteCombo)
    : [];
}

function floorRows(
  deck: Deck,
  stats: DeckStats,
  comboData: ComboData
): readonly BracketFloorRow[] {
  const played = playedDeckCards(deck);
  return [
    gameChangerRow(stats),
    permanentFastManaRow(stats),
    comboData.kind === "found"
      ? twoCardComboRow(twoCardCombosIn(comboData))
      : comboNotCheckedRow(comboData),
    countedRestrictionRow("massLandDenial", massLandDenialCards(played)),
    countedRestrictionRow("extraTurns", extraTurnCards(played)),
  ];
}

/**
 * The floor the estimate reads: the highest floor among the checked rows
 * `estimateFloors` names, Bracket 1 when none sets one (I-77 1.3). The audit
 * prints these rows, so the floor it shows and the floor the estimate reads
 * come from one place, and a rule the method adds to `estimateFloors` moves
 * the estimate with no second change.
 *
 * @param floors - the assessment's floor rows
 * @param estimateFloors - the rules whose floor sets the estimate
 * @returns a bracket from 1 to 5
 */
export function estimateFloorOf(
  floors: readonly BracketFloorRow[],
  estimateFloors: readonly BracketRestriction[]
): BracketLevel {
  const counted = new Set(estimateFloors);
  const countedFloors = new Set(
    floors.flatMap((row) =>
      row.status === "checked" && counted.has(row.rule) ? [row.floor] : []
    )
  );
  return BRACKET_LEVELS.findLast((level) => countedFloors.has(level)) ?? 1;
}

function comboSourceOf(comboData: ComboData): ComboSource {
  if (comboData.kind !== "found") return { kind: comboData.kind };
  return {
    kind: "commanderSpellbook",
    fetchedAt: comboData.fetchedAt,
    variantIds: sortedUniqueNames(comboData.combos.map((combo) => combo.id)),
  };
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** The measures more than one term reads, in the order terms first read them (I-77 2.4). */
function sharedInputsOf(terms: readonly BracketTerm[]): readonly TermMeasure[] {
  const readers = new Map<TermMeasure, number>();
  for (const input of terms.flatMap((term) => term.inputs)) {
    readers.set(input.name, (readers.get(input.name) ?? 0) + 1);
  }
  return [...readers].filter(([, count]) => count > 1).map(([name]) => name);
}

function heuristicPartOf(deck: Deck, stats: DeckStats): HeuristicPart {
  const terms = scoreBracketTerms(deck, stats);
  const heuristic = mean(terms.map((term) => term.score));
  return {
    kind: stats.totalCards < HEURISTIC_MINIMUM_CARDS ? "tooFewCards" : "scored",
    // The card count is printed data: exact (I-77 3.1).
    deckSize: { count: stats.totalCards, certainty: "exact" },
    terms,
    heuristic,
    reading: toEstimatedBracket(heuristic),
    sharedInputs: sharedInputsOf(terms),
    boardWipeWeight: BOARD_WIPE_WEIGHT,
  };
}

/** The higher of the rounded heuristic and the floor. */
function atLeast(floor: BracketLevel, reading: BracketLevel): BracketLevel {
  return floor > reading ? floor : reading;
}

/** Rounds a reading to the bracket it stands for, from 1 to the heuristic ceiling. */
function toEstimatedBracket(reading: number): BracketLevel {
  const rounded = Math.min(HEURISTIC_CEILING, Math.max(1, Math.round(reading)));
  return parseBracketLevel(rounded) ?? 1;
}

/** Cards no classifier rule gives a role, named so none is dropped (I-77 4.2). */
function unclassifiedCards(deck: Deck): readonly string[] {
  return sortedUniqueNames(
    deck.cards
      .filter((card) => card.zone === "main" && card.category === "other")
      .map((card) => card.name)
  );
}

/**
 * The bracket the floor and the heuristic read together, whatever the deck's
 * size: the higher of the two. It is the estimate of a list of 60 cards or
 * more. `scoreBracket` keeps it as `overall`; the builder's badge and summary
 * bar show `estimate` since the audit view (slice 2), so a shorter list shows
 * its floor there.
 *
 * @param assessment - an assessment from `explainBracket`
 * @returns a bracket from 1 to 5
 */
export function heuristicReading(assessment: BracketAssessment): BracketLevel {
  return atLeast(assessment.floor, assessment.heuristicPart.reading);
}

/**
 * Each term's score by key, as `BracketScore.dimensions` holds them.
 *
 * @param assessment - an assessment from `explainBracket`
 * @returns the five term scores, 1 to 4
 */
export function termScores(
  assessment: BracketAssessment
): Record<BracketTermKey, number> {
  const scores = { ramp: 1, draw: 1, removal: 1, winSpeed: 1, avgCmc: 1 };
  for (const term of assessment.heuristicPart.terms) {
    scores[term.key] = term.score;
  }
  return scores;
}

/**
 * Explains the bracket estimate of a Commander deck list.
 *
 * The same list, rules version, method version and combo data give the same
 * assessment whatever the card order (I-77 1.5). Combo data that is pending,
 * unavailable or never looked up leaves the two-card-combo floor unchecked and
 * the assessment incomplete (4.3). A list under 60 cards keeps its terms for the record,
 * but only its floors set the estimate (2.6).
 *
 * @param input - the deck, its stats and the combos Spellbook found for it
 * @returns the assessment, or null for a format without bracket scoring
 */
export function explainBracket(
  input: BracketAssessmentInput
): BracketAssessment | null {
  const { deck, stats, comboData } = input;
  if (!getFormatConfig(deck.format).hasBracketScoring) return null;

  const floors = floorRows(deck, stats, comboData);
  const floor = estimateFloorOf(floors, ESTIMATE_FLOORS);
  const heuristicPart = heuristicPartOf(deck, stats);
  const scored = heuristicPart.kind === "scored";
  const decidedByHeuristic = scored && heuristicPart.heuristic > floor;

  return {
    methodVersion: BRACKET_METHOD_VERSION,
    rulesVersionId: BRACKET_RULES_VERSION,
    rulesSource: BRACKET_RULES_SOURCE,
    gameChangersSource: GAME_CHANGERS_LIST_SOURCE,
    comboSource: comboSourceOf(comboData),
    floors,
    estimateFloors: ESTIMATE_FLOORS,
    floor,
    heuristicPart,
    estimate: scored ? atLeast(floor, heuristicPart.reading) : floor,
    decidedBy: decidedByHeuristic ? "heuristic" : "floor",
    unclassified: unclassifiedCards(deck),
    blindSpots: BRACKET_BLIND_SPOTS,
    complete: comboData.kind === "found",
    estimatedCountRules: ESTIMATED_COUNT_RULES,
  };
}
