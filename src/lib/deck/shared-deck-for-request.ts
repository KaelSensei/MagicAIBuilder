/**
 * The deck behind a share link, read once per request.
 *
 * Deck-building context, server only. The share page (`/share/[token]`), its
 * table view and their `generateMetadata` all need the deck; React's `cache()`
 * gives one request one read. It never reads the session: every holder of the
 * link sees the same deck.
 *
 * @module deck/shared-deck-for-request
 */
import "server-only";
import { cache } from "react";
import type { ApiSharedDeck } from "@/lib/deck/share-types";
import { findSharedDeckCached } from "@/lib/deck/shared-deck-lookup";
import { logger } from "@/lib/logger";

/**
 * The deck behind `token`, read in-process from Next's data cache under the
 * token's tag, so revoking the link purges it at once (OD-12).
 *
 * A database failure is logged and reads as a missing deck, as the HTTP read
 * did before; the link holder sees the not-found page, not a 500.
 *
 * @param token - the share token from the URL, unchecked
 * @returns the deck, or null for an unknown, malformed or revoked token
 */
export const fetchSharedDeck = cache(
  async (token: string): Promise<ApiSharedDeck | null> => {
    try {
      const lookup = await findSharedDeckCached(token);
      return lookup.status === "found" ? lookup.deck : null;
    } catch (error) {
      // No token in the log: it is a bearer capability.
      logger.error(
        error instanceof Error ? error.message : "unknown",
        "/share/[token]"
      );
      return null;
    }
  }
);
