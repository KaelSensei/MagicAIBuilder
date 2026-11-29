/**
 * Where the platform route (I-50 slice 1) reads printings from: the adapter
 * between Scryfall's card objects and the fields `card-platform.ts` uses.
 *
 * @module scryfall/platform-card-reader
 */
import "server-only";
import type { PlatformCardSource } from "./card-platform";
import { getCardById } from "./client";

/**
 * One printing's platform fields.
 *
 * @param id - a Scryfall card id
 * @returns the fields, or null when the card could not be read
 */
export async function loadPlatformCard(
  id: string
): Promise<PlatformCardSource | null> {
  try {
    const card = await getCardById(id);
    return {
      id: card.id,
      oracle_id: card.oracle_id,
      set: card.set,
      collector_number: card.collector_number,
      games: card.games,
      arena_id: card.arena_id,
      mtgo_id: card.mtgo_id,
      artist: card.artist,
      layout: card.layout,
      legalities: card.legalities,
    };
  } catch {
    return null;
  }
}
