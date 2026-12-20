/**
 * The basic land each colour identity may run, by name.
 *
 * Deck building, pure. Read by the size repair of a generated deck (`ai/generated-deck-size.ts`) and
 * by the basics that complete a deck (`basic-land-split.ts`). Snow basics are left out on purpose.
 *
 * @module deck/basic-land-names
 */
import type { PipColor } from "./mana-alignment";

/** The basic land that taps for each colour (CR 305.6). */
export const BASIC_LAND_FOR = {
  W: "Plains",
  U: "Island",
  B: "Swamp",
  R: "Mountain",
  G: "Forest",
} as const satisfies Readonly<Record<PipColor, string>>;

/** The basic land a colourless command zone may run: it makes no coloured mana (CR 903.5d). */
export const COLORLESS_BASIC_LAND = "Wastes";

/** The name of a basic land this product adds by itself. */
export type BasicLandName =
  (typeof BASIC_LAND_FOR)[PipColor] | typeof COLORLESS_BASIC_LAND;
