/**
 * The deck this request's viewer may see, read once per request.
 *
 * Deck-building context, server only. The public deck page (`/deck/[id]`), its
 * table view and their `generateMetadata` all need the deck; React's `cache()`
 * gives one request one read. Who may see what stays with
 * `findDeckForViewer`.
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
