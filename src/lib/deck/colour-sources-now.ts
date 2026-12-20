/**
 * The sources a Commander deck has now for each target colour: its land sources, then the partial
 * sources added to them (I-58 requirements 3.5, 3.6 and 3.8).
 *
 * Context: deck analysis, mana base (I-58 slice 3). Pure. `colour-check.ts` calls it with the
 * targets, in the on-demand Mana base check panel's chunk.
 * Not responsible for: the counts (`colour-land-sources.ts`, `colour-partial-sources.ts`) or the
 * targets (`colour-source-targets.ts`).
 *
 * @module deck/colour-sources-now
 */
import type { ClassifiedRow } from "./classified-rows";
import {
  countColourLandSources,
  type LandSources,
} from "./colour-land-sources";
import {
  countColourPartialSources,
  type PartialSources,
} from "./colour-partial-sources";
import type { ColourDemand } from "./colour-source-targets";
import type { PipColor } from "./mana-alignment";

/** What the two counts read. */
export interface ColourSourcesInput {
  /** The 99's main-deck rows, classified once (`classifyRows`) */
  readonly rows: readonly ClassifiedRow[];
  /** The commanders' colour identity, for a card that makes "your commander's color identity" */
  readonly identity: readonly PipColor[];
  /** The target colours, each with the spell that drives it */
  readonly targets: readonly ColourDemand[];
}

/** Every target colour's sources now. */
export interface ColourSourcesNow {
  readonly landSources: LandSources;
  readonly partialSources: PartialSources;
}

/**
 * Counts each target colour's land sources, then its partial sources toward its driver. A colour
 * with no target, its cards all skipped by the player (3.3), is not counted.
 *
 * @example
 * countColourSourcesNow({ rows: classifyRows(library), identity: ["G"], targets: [greenTarget] });
 * // → { landSources: { colours: [{ colour: "G", lands: 34, … }], … }, partialSources: { … } }
 *
 * @param input - the classified 99, the commanders' identity and the target colours
 * @returns both counts, each in the order of the targets
 */
export function countColourSourcesNow(
  input: ColourSourcesInput
): ColourSourcesNow {
  const { rows, identity, targets } = input;
  const driverManaValues = new Map(
    targets.flatMap(({ colour, target }) =>
      target ? [[colour, target.manaValue] as const] : []
    )
  );
  const landSources = countColourLandSources({
    rows,
    identity,
    colours: [...driverManaValues.keys()],
  });
  const colours = landSources.colours.flatMap((lands) => {
    const driverManaValue = driverManaValues.get(lands.colour);
    return driverManaValue === undefined ? [] : [{ lands, driverManaValue }];
  });
  return {
    landSources,
    partialSources: countColourPartialSources({ rows, identity, colours }),
  };
}
