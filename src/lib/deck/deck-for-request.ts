/**
 * The deck this request's viewer may see, read once per request.
 *
 * Deck-building context, server only. The public deck page (`/deck/[id]`), its
 * table view and their `generateMetadata` all need the deck; React's `cache()`
 * gives one request one read. So does the original a copied deck credits,
 * which the page and its link preview both name. Who may see what stays with
 * `findDeckForViewer` and `findPublicForkSource`.
 *
 * @module deck/deck-for-request
 */
import "server-only";
import { cache } from "react";
import { readViewerId } from "@/lib/auth/session-registry/current-session";
import {
  findDeckForViewer,
  type DeckForViewer,
} from "@/lib/deck/deck-for-viewer";
import { viewerDeckOnBuild, type DeckOnBuild } from "@/lib/deck/deck-on-build";
import type { PublicDeck } from "@/lib/deck/public-deck";
import { findPublicForkSource } from "@/lib/deck/public-fork-source";

/**
 * The deck as this request's viewer may see it.
 *
 * @param id - the deck id from the URL
 * @returns the owner's whole deck, the public view of a public deck, or null
 *   when the deck is missing or private to someone else
 * @throws whatever Prisma throws when the database is unavailable
 */
export const fetchDeckForViewer = cache(
  async (id: string): Promise<DeckForViewer | null> => {
    return findDeckForViewer(id, await readViewerId());
  }
);

/**
 * The deck as this request's viewer may see it, on one of the builds its owner shows (I-55 9.2).
 *
 * @param slug - the build the address names, unchecked; null for the main build
 * @returns null as {@link fetchDeckForViewer} does
 * @throws when the deck, or a build it shows, cannot be read
 */
export async function fetchDeckOnBuild(
  id: string,
  slug: string | null
): Promise<DeckOnBuild<PublicDeck> | null> {
  const deck = await fetchDeckForViewer(id);
  return deck && viewerDeckOnBuild(deck, await readViewerId(), slug);
}

/**
 * The public original of a copied deck; see {@link findPublicForkSource},
 * which never rejects.
 */
export const fetchForkSource = cache(findPublicForkSource);
