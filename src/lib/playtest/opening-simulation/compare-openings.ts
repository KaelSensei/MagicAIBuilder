/**
 * Two lists of a deck on the same shuffles: the current one and a saved version, compared figure by
 * figure (I-21 slice 5, requirements 4.1 to 4.3).
 *
 * Context: playtest, the opening simulation. Both lists play every game from the same random
 * numbers (`openingGames`), under one policy and at one table, so each game of one has its twin in
 * the other. A keep rate is given over all the games ("kept by the free seven at the latest"),
 * because the hands dealt after a mulligan belong to different games in the two lists.
 * Not responsible for: the test (`paired-difference.ts`), or which saved version is read.
 *
 * @module playtest/opening-simulation/compare-openings
 */
import type { PipColor } from "@/lib/deck/mana-alignment";
import { observedShare, type ObservedShare } from "./observed-share";
import { pairedDifference, type PairedDifference } from "./paired-difference";
import {
  handSizes,
  openingGames,
  REPORTED_TURNS,
  type GameOutcome,
  type OpeningsSetup,
} from "./play-games";
import type { SimulatedLibrary } from "./simulated-library";

/** What decides every figure of a comparison: the current deck's setup, and the version's list. */
export interface ComparisonSetup extends OpeningsSetup {
  /** The saved version, read for the same table as `library` */
  readonly version: SimulatedLibrary;
}

/** What a compared figure counts, always over all the games played. */
export type ComparedFigure =
  | {
      /** Games that kept a hand after at most so many mulligans */
      readonly kind: "kept";
      readonly mulligans: number;
      /** Cards in the hand after that many mulligans */
      readonly size: number;
    }
  /** Games with a land drop on every turn up to this one (CR 305.2) */
  | { readonly kind: "land-drop"; readonly turn: number }
  /** Games that had drawn a land of the colour by the turn */
  | {
      readonly kind: "colour";
      readonly colour: PipColor;
      readonly turn: number;
    };

/** One figure for both lists, and what the run can say of the gap between them. */
export interface FigureComparison {
  readonly figure: ComparedFigure;
  readonly current: ObservedShare;
  readonly version: ObservedShare;
  readonly difference: PairedDifference;
}

/** What a comparison found. */
export interface ComparisonReport {
  /** Games played by each list */
  readonly games: number;
  /** The hands, the land drops, then each colour both lists ask for; empty before any game */
  readonly figures: readonly FigureComparison[];
  /** Colours one list only asks for, in the lists' order: there is nothing to compare them with */
  readonly coloursOfOneList: readonly PipColor[];
}

/** A comparison under way. */
export interface OpeningComparison {
  /** Plays that many more games with each list. */
  readonly play: (games: number) => void;
  readonly report: () => ComparisonReport;
}

/** A figure, how to read it from a game of each list, and the games counted so far. */
interface Tally {
  readonly figure: ComparedFigure;
  readonly inCurrent: (game: GameOutcome) => boolean;
  readonly inVersion: (game: GameOutcome) => boolean;
  both: number;
  onlyCurrent: number;
  onlyVersion: number;
}

/** A figure read the same way from both lists, with no game counted. */
function tallyOf(
  figure: ComparedFigure,
  inCurrent: Tally["inCurrent"],
  inVersion: Tally["inVersion"] = inCurrent
): Tally {
  return {
    figure,
    inCurrent,
    inVersion,
    both: 0,
    onlyCurrent: 0,
    onlyVersion: 0,
  };
}

/** One tally per figure the two lists share. */
function talliesFor({ library, version }: ComparisonSetup): readonly Tally[] {
  // The last hand is always kept, so "kept by then" says nothing of it.
  const hands = handSizes(library.firstMulliganFree)
    .slice(0, -1)
    .map((size, mulligans) =>
      tallyOf(
        { kind: "kept", mulligans, size },
        (game) => game.mulligans <= mulligans
      )
    );
  const landDrops = REPORTED_TURNS.map((turn, index) =>
    tallyOf({ kind: "land-drop", turn }, (game) => game.landDrops[index])
  );
  const colours = library.colours.flatMap((colour, inLibrary) => {
    const inVersion = version.colours.indexOf(colour);
    if (inVersion === -1) return [];
    return REPORTED_TURNS.map((turn, index) =>
      tallyOf(
        { kind: "colour", colour, turn },
        (game) => game.colours[inLibrary][index],
        (game) => game.colours[inVersion][index]
      )
    );
  });
  return [...hands, ...landDrops, ...colours];
}

/** Counts one pair of games. */
function count(tally: Tally, current: GameOutcome, version: GameOutcome): void {
  const inCurrent = tally.inCurrent(current);
  const inVersion = tally.inVersion(version);
  if (inCurrent && inVersion) tally.both += 1;
  else if (inCurrent) tally.onlyCurrent += 1;
  else if (inVersion) tally.onlyVersion += 1;
}

/** A tally as shares and a verdict; nothing before the first game. */
function compared(tally: Tally, games: number): readonly FigureComparison[] {
  const { figure, both, onlyCurrent, onlyVersion } = tally;
  const current = observedShare(both + onlyCurrent, games);
  const version = observedShare(both + onlyVersion, games);
  if (current === null || version === null) return [];
  const difference = pairedDifference({ onlyCurrent, onlyVersion, games });
  return [{ figure, current, version, difference }];
}

/** The colours of `ones` that `others` does not hold. */
const missingFrom = (
  others: readonly PipColor[],
  ones: readonly PipColor[]
): readonly PipColor[] => ones.filter((colour) => !others.includes(colour));

/**
 * Starts a comparison of the current deck with a saved version.
 *
 * @example
 * const comparison = startComparison({ library, version, policy: "lands", seed: 482913 });
 * comparison.play(10_000);
 * comparison.report().figures[0].difference.verdict; // → { kind: "more" }
 *
 * @param setup - both libraries, the policy and the seed; the same four give the same report, and
 *   the current deck's shares are those a run of its own gives with that seed
 * @returns the comparison, with no game played yet
 */
export function startComparison(setup: ComparisonSetup): OpeningComparison {
  const { library, version } = setup;
  const nextOfCurrent = openingGames(setup);
  const nextOfVersion = openingGames({ ...setup, library: version });
  const tallies = talliesFor(setup);
  let games = 0;
  return {
    play: (more) => {
      for (let played = 0; played < more; played += 1) {
        const current = nextOfCurrent();
        const saved = nextOfVersion();
        for (const tally of tallies) count(tally, current, saved);
      }
      games += more;
    },
    report: () => ({
      games,
      figures: tallies.flatMap((tally) => compared(tally, games)),
      coloursOfOneList: [
        ...missingFrom(version.colours, library.colours),
        ...missingFrom(library.colours, version.colours),
      ],
    }),
  };
}
