/**
 * The bracket score behind the builder's term bars, combo and Game Changer
 * badges and warnings (`useBracketScore`, `BracketIndicator`): a projection of
 * `explainBracket`, which owns the floors, the terms and the estimate (I-77
 * slice 1). The badge's number is the assessment's `estimate` (slice 2), not
 * this score's `overall`. This module adds the warnings, as values the screen
 * words in the player's language (`deck-warning.ts`). The target warning is
 * not one of them: the badge words it from the estimate it shows
 * (`target-mismatch.ts`, I-77 11.3).
 *
 * @module deck/bracket
 */
import type { Deck } from "./types";
import type { DeckStats, BracketScore } from "./analysis-types";
import type { Combo } from "@/modules/combos";
import type { BracketAssessment } from "./bracket-assessment";
import type { AdvisedCount, DeckWarning } from "./deck-warning";
import { minimumBracket, permanentFastManaIn } from "./bracket-floor";
import { getCompanionDeckWarnings } from "./companion";
import {
  explainBracket,
  heuristicReading,
  termScores,
} from "./explain-bracket";
import { sortedUniqueNames } from "./sorted-unique-names";

/** The count of a checked floor row, 0 when the row was not checked. */
function floorCount(
  assessment: BracketAssessment,
  rule: "gameChangers" | "twoCardCombos"
): number {
  const row = assessment.floors.find((floorRow) => floorRow.rule === rule);
  return row?.status === "checked" ? row.count : 0;
}

/** CR 903.5a: a Commander deck has exactly 100 cards, its commander included. */
const COMMANDER_DECK_SIZE = 100;

/** Ramp and draw cards the composition warnings advise. No published source is recorded for it. */
const ADVISED_RAMP_AND_DRAW: AdvisedCount = { min: 8, max: 12 };

/** Lands the composition warning advises. No published source is recorded for it. */
const ADVISED_LANDS: AdvisedCount = { min: 33, max: 38 };

/** The banned cards and the cards outside the commander's colour identity. */
function legalityWarnings(stats: DeckStats): DeckWarning[] {
  const warnings: DeckWarning[] = [];
  if (stats.bannedCards.length > 0) {
    warnings.push({
      kind: "bannedCards",
      names: sortedUniqueNames(stats.bannedCards),
    });
  }
  if (stats.colorIdentityViolations.length > 0) {
    warnings.push({
      kind: "colorIdentity",
      names: sortedUniqueNames(stats.colorIdentityViolations),
    });
  }
  return warnings;
}

/** The two-card infinite combos and the floor they set. */
function comboWarnings(twoCardInfiniteCombos: number): DeckWarning[] {
  if (twoCardInfiniteCombos === 0) return [];
  return [
    {
      kind: "twoCardCombos",
      count: twoCardInfiniteCombos,
      bracket: minimumBracket({
        gameChangers: 0,
        twoCardCombos: twoCardInfiniteCombos,
      }),
    },
  ];
}

/** The Game Changers: by name, or by the floor they set. */
function gameChangerWarnings(
  count: number,
  list: readonly string[]
): DeckWarning[] {
  if (count === 0) return [];
  const bracket = minimumBracket({
    gameChangers: count,
    permanentFastMana: permanentFastManaIn(list).length,
    twoCardCombos: 0,
  });
  // Name the floor once the count passes the first bracket that admits Game Changers.
  if (bracket > minimumBracket({ gameChangers: 1, twoCardCombos: 0 })) {
    return [{ kind: "gameChangerFloor", count, bracket }];
  }
  return [{ kind: "gameChangers", count, names: sortedUniqueNames(list) }];
}

/** What the deck is short of. */
function compositionWarnings(stats: DeckStats): DeckWarning[] {
  const warnings: DeckWarning[] = [];
  if (stats.ramp < 6) {
    warnings.push({
      kind: "lowRamp",
      count: stats.ramp,
      advised: ADVISED_RAMP_AND_DRAW,
    });
  }
  if (stats.draw < 5) {
    warnings.push({
      kind: "lowDraw",
      count: stats.draw,
      advised: ADVISED_RAMP_AND_DRAW,
    });
  }
  if (stats.lands < 33) {
    warnings.push({
      kind: "lowLands",
      count: stats.lands,
      advised: ADVISED_LANDS,
    });
  }
  if (stats.totalCards < COMMANDER_DECK_SIZE) {
    warnings.push({
      kind: "incompleteDeck",
      count: stats.totalCards,
      deckSize: COMMANDER_DECK_SIZE,
    });
  }
  return warnings;
}

function deckWarnings(
  deck: Deck,
  stats: DeckStats,
  twoCardInfiniteCombos: number
): readonly DeckWarning[] {
  return [
    ...legalityWarnings(stats),
    ...comboWarnings(twoCardInfiniteCombos),
    ...gameChangerWarnings(stats.gameChangersCount, stats.gameChangersList),
    ...compositionWarnings(stats),
    ...getCompanionDeckWarnings(deck),
  ];
}

/**
 * Scores a deck: its bracket with the five term scores and the warnings.
 *
 * The projection of `explainBracket` with the combos Spellbook found, so the
 * builder and the audit read one computation. `overall` is the heuristic
 * reading at every deck size: on a list under 60 cards the audit's estimate
 * is the floor alone, so the builder's badge and summary bar show the
 * assessment's `estimate` instead (I-77 slice 2). The warnings leave out the
 * target mismatch, which the badge reads from that estimate
 * (`targetMismatch`, I-77 11.3).
 *
 * @param deck - the deck; only Commander formats are scored
 * @param stats - the stats `computeDeckStats` gives that deck
 * @param combos - the combos Spellbook found; none when the lookup failed
 * @returns the score, or null for a format without bracket scoring
 */
export function scoreBracket(
  deck: Deck,
  stats: DeckStats,
  combos: readonly Combo[] = []
): BracketScore | null {
  const assessment = explainBracket({
    deck,
    stats,
    comboData: { kind: "found", combos, fetchedAt: null },
  });
  if (assessment === null) return null;

  const dimensions = termScores(assessment);
  const twoCardInfiniteCombos = floorCount(assessment, "twoCardCombos");
  return {
    overall: heuristicReading(assessment),
    dimensions,
    gameChangers: floorCount(assessment, "gameChangers"),
    twoCardInfiniteCombos,
    warnings: deckWarnings(deck, stats, twoCardInfiniteCombos),
  };
}
