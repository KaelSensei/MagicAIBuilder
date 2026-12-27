/**
 * The basic lands a colourless commander still lets a Brawl deck hold.
 *
 * Format-rules context (still under `lib/deck`, see architecture.md), pure;
 * read by the colour identity check. CR 903.12e: if the commander has no
 * colours in its identity, the deck may contain any number of basic lands of
 * one basic land type of the player's choice, an exception to CR 903.5d.
 * Commander has no such exception.
 *
 * @module deck/colourless-basic-lands
 */
import { isBasicLand } from "@/lib/scryfall/type-line";
import { compareCodeUnits } from "@/lib/text/code-unit-order";
import { BASIC_LAND_FOR } from "./basic-land-names";

/** What the exception reads of a main-deck row. */
interface LandRow {
  readonly typeLine: string;
  readonly quantity: number;
}

/** The five basic land types (CR 305.6), by name, so that a tie has one answer. */
const BASIC_LAND_TYPES: readonly string[] =
  Object.values(BASIC_LAND_FOR).toSorted(compareCodeUnits);

/** The basic land type of a basic land, a snow one included; undefined for any other card. */
function basicTypeOf({ typeLine }: LandRow): string | undefined {
  return isBasicLand(typeLine)
    ? BASIC_LAND_TYPES.find((type) => typeLine.includes(type))
    : undefined;
}

/**
 * The basic lands admitted under a colourless Brawl commander (CR 903.12e).
 * The deck does not say which type the player chose, so it is taken to be the
 * one with the most copies, the first by name when two have as many.
 *
 * @param rows - The deck's main-deck rows
 * @returns Whether a row is a basic land of the chosen type
 */
export function basicsOfTheChosenType(
  rows: readonly LandRow[]
): (row: LandRow) => boolean {
  const copies = new Map<string, number>();
  for (const row of rows) {
    const type = basicTypeOf(row);
    if (type) copies.set(type, (copies.get(type) ?? 0) + row.quantity);
  }
  const most = Math.max(...copies.values());
  const chosen = BASIC_LAND_TYPES.find((type) => copies.get(type) === most);
  return (row) => chosen !== undefined && basicTypeOf(row) === chosen;
}
