/**
 * Every row a build holds, in the printings the deck has, to count the copies it needs (I-55 8.1).
 *
 * Deck building, pure. `build-view.ts` merges a card's printings into one line, as the screen shows
 * them; a count of copies needs each. How the lists of a deck add up is in `copies-needed.ts`.
 *
 * @module deck/builds/build-copies
 */
import { lineKey } from "@/lib/deck/bulk-edit";
import { commandSlotOf } from "@/lib/deck/bulk-edit-command-zone";
import { resolveBuild } from "@/lib/deck/deck-build";
import { isDeckZone } from "@/lib/deck/drop-targets";
import type { DeckZone } from "@/lib/deck/types";
import {
  buildListOf,
  orderedCards,
  type BuildCard,
  type BuildChangeWithCard,
  type ListedRow,
} from "./build-rows";
import type { CountedBuild } from "./deck-build-store";

/** A deck row as the database holds it, its zone not checked. */
export type StoredRow = Omit<ListedRow, "zone"> & { readonly zone: string };

/** A deck with its own rows, the main build, and its other builds. */
export interface DeckWithCountedBuilds {
  readonly id: string;
  readonly name: string;
  readonly cards: readonly StoredRow[];
  /** In the player's order. */
  readonly builds: readonly CountedBuild[];
}

/** A zone nobody knows reads as the main deck, as in a saved version (`restoredDeckCards`). */
const zoneOf = (zone: string): DeckZone => (isDeckZone(zone) ? zone : "main");

const placeOf = (row: StoredRow): string =>
  commandSlotOf(row) ?? lineKey(row.name, zoneOf(row.zone));

/**
 * Every row a build holds: the main build's own rows, but where a change applies. A change the
 * main build overtook leaves the main build's, as on the build's screen (4.2).
 *
 * @param main - the deck's rows now
 * @returns main's rows as given, in every printing they have, and the build's own cards
 */
export function rowsInBuild<Row extends StoredRow>(
  main: readonly Row[],
  changes: readonly BuildChangeWithCard[]
): readonly (Row | BuildCard)[] {
  const places = new Map<string, readonly (Row | BuildCard)[]>();
  for (const row of main) {
    const place = placeOf(row);
    places.set(place, [...(places.get(place) ?? []), row]);
  }
  const list = buildListOf(
    main.map((row) => ({ ...row, zone: zoneOf(row.zone) }))
  );
  const cardOf = new Map(changes.map(({ change, card }) => [change, card]));
  const { statuses } = resolveBuild(list, [...cardOf.keys()]);
  for (const { change, status } of statuses) {
    if (status !== "applied") continue;
    const card = cardOf.get(change);
    if (change.target === "commandSlot") {
      places.set(change.slot, change.value !== null && card ? [card] : []);
      continue;
    }
    const { name, zone, value } = change;
    const place = lineKey(name, zone);
    const quantity = value?.quantity ?? 0;
    places.set(
      place,
      card ? [{ ...card, quantity }] : take(places.get(place) ?? [], quantity)
    );
  }
  return [...places.values()].flat();
}

/**
 * That many copies of one card, from the printings the main build holds: a deck with a card in two
 * printings needs no third copy of one for a build that plays two. Copies in excess are of the
 * first printing, the one the build's line names.
 */
function take<Row extends StoredRow>(
  rows: readonly Row[],
  quantity: number
): readonly Row[] {
  const taken: Row[] = [];
  let left = quantity;
  for (const row of orderedCards(rows)) {
    const copies = Math.min(row.quantity, left);
    left -= copies;
    if (copies > 0) taken.push({ ...row, quantity: copies });
  }
  return taken.map((row, index) =>
    index === 0 ? { ...row, quantity: row.quantity + left } : row
  );
}
