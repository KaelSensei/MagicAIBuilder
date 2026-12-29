/**
 * Which copies of one card changed place between two lists, and which left or came (I-55 3.8).
 *
 * Deck building, pure. The deck comparison and the comparison of builds share it, so that a card
 * moved to the sideboard reads as moved in both.
 *
 * @module deck/zone-moves
 */

/** Copies that went from one place to another. */
export interface CopiesMoved<Place> {
  readonly from: Place;
  readonly to: Place;
  readonly quantity: number;
}

/** One card's changes: the copies that moved, and what the moves leave to say. */
export interface PlaceChanges<Place> {
  readonly moves: readonly CopiesMoved<Place>[];
  /** Copies that left a place (below 0) or came to it (above 0), all of the same sign. */
  readonly rest: ReadonlyMap<Place, number>;
}

/**
 * @param changes - how many copies more or fewer each place holds; its order decides which copies
 *   are paired, so give the places in a fixed one
 */
export function splitMoves<Place>(
  changes: ReadonlyMap<Place, number>
): PlaceChanges<Place> {
  const rest = new Map([...changes].filter(([, copies]) => copies !== 0));
  const moves: CopiesMoved<Place>[] = [];
  const settle = (place: Place, copies: number): void => {
    if (copies === 0) rest.delete(place);
    else rest.set(place, copies);
  };
  for (const [from] of changes) {
    for (const [to] of changes) {
      const gone = -(rest.get(from) ?? 0);
      const come = rest.get(to) ?? 0;
      const quantity = Math.min(gone, come);
      if (quantity <= 0) continue;
      moves.push({ from, to, quantity });
      settle(from, quantity - gone);
      settle(to, come - quantity);
    }
  }
  return { moves, rest };
}
