/**
 * What sets a printing apart, by name (I-57 requirement 7.1: a treatment is
 * always named in text). The names are keys of the catalogs.
 *
 * Card catalog, pure.
 *
 * @module printing/printing-treatments
 */
import { isExcludedBy, type PrintingFacts } from "./choose-printing";
import { PRINTING_EXCLUSIONS, type PrintingExclusion } from "./printing-rule";

/** A treatment, or a group of printings a rule can leave out. */
export type PrintingTreatment =
  | "borderless"
  | "fullArt"
  | "showcase"
  | "extendedArt"
  | "classicFrame"
  | PrintingExclusion;

type TreatmentCheck = readonly [
  PrintingTreatment,
  (printing: PrintingFacts) => boolean,
];

const hasEffect = (effect: string) => (printing: PrintingFacts) =>
  (printing.frame_effects ?? []).includes(effect);

/** In the order they are read out. Field values: https://scryfall.com/docs/api/frames, read 2026-12-27. */
const CHECKS: readonly TreatmentCheck[] = [
  ["borderless", ({ border_color: border }) => border === "borderless"],
  ["fullArt", ({ full_art: isFullArt }) => isFullArt === true],
  ["showcase", hasEffect("showcase")],
  ["extendedArt", hasEffect("extendedart")],
  ["classicFrame", ({ frame }) => frame === "1993" || frame === "1997"],
  ...PRINTING_EXCLUSIONS.map((group): TreatmentCheck => [
    group,
    (printing) => isExcludedBy(printing, group),
  ]),
];

/** @returns the printing's treatments; none for an ordinary printing */
export function printingTreatments(
  printing: PrintingFacts
): readonly PrintingTreatment[] {
  return CHECKS.flatMap(([treatment, has]) =>
    has(printing) ? [treatment] : []
  );
}
