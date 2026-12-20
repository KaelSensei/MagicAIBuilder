/**
 * The colour half of the Mana base check: each colour's source target and driver, and the sources
 * the deck has now for it (I-58 requirements 3.1 to 3.8).
 *
 * Context: deck analysis, mana base (I-58 slice 3). Pure. The on-demand Mana base check panel
 * calls it on what `buildManaBaseCheck` hands over, so none of it weighs on the builder's first
 * load.
 * Not responsible for: the targets (`colour-source-targets.ts`), the counts
 * (`colour-sources-now.ts`) or the deck's land count and formula (`mana-base-check.ts`).
 *
 * @module deck/colour-check
 */
import type { ClassifiedRow } from "./classified-rows";
import {
  buildColourSourceTargets,
  type ColourSourceTargets,
  type DemandRow,
} from "./colour-source-targets";
import {
  countColourSourcesNow,
  type ColourSourcesNow,
} from "./colour-sources-now";
import type { PipColor } from "./mana-alignment";

/** What the colour check reads of a deck. `buildManaBaseCheck` hands it over. */
export interface ColourCheckInput {
  /** The commander and, with a partner ability, the second commander (3.3) */
  readonly commanders: readonly DemandRow[];
  /** The 99's main-deck rows, classified once (`classifyRows`) */
  readonly rows: readonly ClassifiedRow[];
  /** The commanders' colour identity, for a card that makes "your commander's color identity" */
  readonly identity: readonly PipColor[];
}

/** Every colour's target, and the sources the deck has now for it. */
export interface ColourCheck extends ColourSourcesNow {
  readonly targets: ColourSourceTargets;
}

/**
 * Each colour's target and driver, then the deck's sources now toward that driver.
 *
 * @example
 * checkColours({ commanders: [], rows: classifyRows(library), identity: ["G"] });
 * // → { targets: { colours: [{ colour: "G", target: { sources: 19, … }, … }], notPlaced: [] },
 * //     landSources: { … }, partialSources: { … } }
 *
 * @param input - the commanders, the classified 99 and the commanders' identity
 * @param notOnCurve - names of the cards the player says are not needed on curve: none of them
 *   drives a colour (3.3). None unless given
 * @returns the targets, and both counts in the order of the targets
 */
export function checkColours(
  input: ColourCheckInput,
  notOnCurve?: ReadonlySet<string>
): ColourCheck {
  const { commanders, rows, identity } = input;
  const targets = buildColourSourceTargets({
    commanders,
    library: rows.map(({ row }) => row),
    notOnCurve,
  });
  return {
    targets,
    ...countColourSourcesNow({ rows, identity, targets: targets.colours }),
  };
}
