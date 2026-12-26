/**
 * Reads the username an account chose for itself, for the account's own pages.
 *
 * Community context. The session does not carry the username, so a page that
 * needs it asks here by the signed-in player's id.
 *
 * @module social/own-username
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";

/** What an account's public page is found under. */
export interface OwnUsername {
  /** The chosen username, in lowercase, or null while none is chosen. */
  readonly username: string | null;
}

/**
 * The username of one account.
 *
 * @param userId - the signed-in player's id
 * @returns the username it chose, or null when the account no longer exists
 * @throws whatever Prisma throws when the database is unavailable
 */
export function readOwnUsername(userId: string): Promise<OwnUsername | null> {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { username: true },
  });
}
