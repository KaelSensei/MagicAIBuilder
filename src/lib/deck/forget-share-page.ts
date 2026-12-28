/**
 * Drops the share page Next keeps for a deck, for a write that must be seen at once: a build its
 * owner hides or deletes (I-55 9.1).
 *
 * Deck building, infrastructure. The public deck page needs nothing of the kind: it is read on every
 * visit. Revoking the link purges the same entries in `DELETE /api/decks/[id]/share`.
 *
 * @module deck/forget-share-page
 */
import "server-only";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { shareLinkCacheTag } from "@/lib/deck/share-link-cache";

/**
 * @param deckId - a deck the caller found to be the player's
 * @throws whatever Prisma throws: the write is then to be tried again
 */
export async function forgetSharePage(deckId: string): Promise<void> {
  const deck = await prisma.deck.findUnique({
    where: { id: deckId },
    select: { shareToken: true },
  });
  if (deck?.shareToken) revalidateTag(shareLinkCacheTag(deck.shareToken));
}
