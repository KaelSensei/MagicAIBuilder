/**
 * The copies one precon's box puts into a collection, and the ones it takes
 * back out (I-17, "I bought this precon").
 *
 * Collection context, domain: pure, shared by the browser and the route. A box
 * is counted by printing, as the collection is. Its copies go to the non-foil
 * rows: the catalogue's lists record no finish.
 *
 * @module collection/precon-box/box-copies
 */
import type { CollectionCard } from "@/lib/collection/types";
import type { PreconCardLine } from "@/lib/precon/catalogue";

/** Non-foil copies by printing. A printing without a copy is absent. */
export type CopyCounts = ReadonlyMap<string, number>;

/** The part of a collection row that is counted here. */
type CountedRow = Pick<CollectionCard, "scryfallId" | "foil" | "quantity">;

/** @returns the copies of the box by printing, lines of one printing added up */
export function boxOf(
  list: readonly Pick<PreconCardLine, "scryfallId" | "quantity">[]
): CopyCounts {
  const box = new Map<string, number>();
  for (const { scryfallId, quantity } of list) {
    box.set(scryfallId, (box.get(scryfallId) ?? 0) + quantity);
  }
  return box;
}

/** @returns the non-foil copies the player owns of the box's printings */
export function countsOf(
  box: CopyCounts,
  owned: readonly CountedRow[]
): CopyCounts {
  return new Map(
    owned
      .filter(({ foil, scryfallId }) => !foil && box.has(scryfallId))
      .map(({ scryfallId, quantity }) => [scryfallId, quantity])
  );
}

/**
 * Whether the collection already holds every copy of the box, so that adding it
 * would be a second one. Foil copies count: a player may have corrected the
 * finish of a card of the first box.
 */
export function holdsBox(
  box: CopyCounts,
  owned: readonly CountedRow[]
): boolean {
  const held = new Map<string, number>();
  for (const { scryfallId, quantity } of owned) {
    held.set(scryfallId, (held.get(scryfallId) ?? 0) + quantity);
  }
  return [...box].every(([id, copies]) => (held.get(id) ?? 0) >= copies);
}

/** @returns the copies of each of the box's printings once it is added to `before` */
export function countsAfterAdding(
  box: CopyCounts,
  before: CopyCounts
): CopyCounts {
  return new Map(
    [...box].map(([id, copies]) => [id, (before.get(id) ?? 0) + copies])
  );
}

/**
 * The copies left once the box is taken back.
 *
 * Of each printing it takes at most what the box put in, and only copies above
 * the ones held before: a copy the player added since stays, and a count they
 * lowered since never goes below what they had.
 *
 * @param before - the copies held before the box was added
 * @param now - the copies held now
 * @returns every printing of the box, 0 for one that leaves the collection
 */
export function countsAfterTakingBack(
  box: CopyCounts,
  before: CopyCounts,
  now: CopyCounts
): CopyCounts {
  return new Map(
    [...box].map(([id, copies]) => {
      const held = now.get(id) ?? 0;
      const addedSince = Math.max(0, held - (before.get(id) ?? 0));
      return [id, held - Math.min(copies, addedSince)];
    })
  );
}
