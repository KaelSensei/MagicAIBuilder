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
import { auth } from "@/lib/auth/config";
import {
  findDeckForViewer,
  type DeckForViewer,
} from "@/lib/deck/deck-for-viewer";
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
    const session = await auth();
    return findDeckForViewer(id, session?.user?.id ?? null);
  }
);

/**
 * The public original of a copied deck; see {@link findPublicForkSource},
 * which never rejects.
 */
export const fetchForkSource = cache(findPublicForkSource);
