/**
 * Which printings a player owns, read from the collection (I-76 requirement 8.3).
 *
 * Deck building, server.
 *
 * @module deck/owned-printings
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";

/**
 * @param userId - the player; null for a deck without one, who owns nothing
 * @param ids - printings to look for; a completion proposes the printing the collection holds (8.3)
 * @returns those the collection holds at least one copy of
 * @throws When the database cannot be read
 */
export async function ownedPrintings(
  userId: string | null,
  ids: readonly string[]
): Promise<ReadonlySet<string>> {
  if (userId === null) return new Set();
  const owned = await prisma.collectionCard.findMany({
    where: { userId, scryfallId: { in: [...ids] }, quantity: { gt: 0 } },
    select: { scryfallId: true },
  });
  return new Set(owned.map(({ scryfallId }) => scryfallId));
}
