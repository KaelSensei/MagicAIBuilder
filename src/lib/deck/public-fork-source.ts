/**
 * The deck a fork credits, for the surfaces anyone may read signed out (I-36
 * requirement 3.1): the deck image and the address the deck page gives it.
 *
 * Community context (infrastructure). A fork stores its original's name and
 * author as they were when it was made (`forkedFromDeckName`,
 * `forkedFromUserName`). Those copies outlive the original's visibility, so
 * nothing here reads them: the names come from the original itself, and only
 * while it is public. An original its owner made private or deleted leaves no
 * credit, and the two cannot be told apart.
 *
 * @module deck/public-fork-source
 */
import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  PUBLIC_DECK_AUTHOR_SELECT,
  PUBLIC_DECK_SELECT,
} from "@/lib/deck/public-deck-select";
import { logger } from "@/lib/logger";
import { displayNameOf } from "@/lib/social/display-name";

/** A public deck that another was forked from, as the credit names it. */
export interface PublicForkSource {
  readonly name: string;
  /** Its author's display name, or null when it has no author to name. */
  readonly author: string | null;
}

/** The original's columns, each taken from the public deck allowlist. */
const FORK_SOURCE_CREDIT_SELECT = {
  name: PUBLIC_DECK_SELECT.name,
  user: {
    select: {
      name: PUBLIC_DECK_AUTHOR_SELECT.name,
      username: PUBLIC_DECK_AUTHOR_SELECT.username,
    },
  },
} as const satisfies Prisma.DeckSelect;

/**
 * Finds the public deck a fork was made from.
 *
 * Never rejects: the credit is one line of an image, so a failed read is
 * logged and leaves the line out.
 *
 * @param sourceDeckId - the fork's `forkedFromDeckId`, null for an original deck
 * @returns the original as it is named today; null when the deck is not a
 *   fork, when its original is private or deleted, or when the read fails
 */
export async function findPublicForkSource(
  sourceDeckId: string | null
): Promise<PublicForkSource | null> {
  if (sourceDeckId === null) return null;
  try {
    const source = await prisma.deck.findFirst({
      where: { id: sourceDeckId, isPublic: true },
      select: FORK_SOURCE_CREDIT_SELECT,
    });
    return source && { name: source.name, author: displayNameOf(source.user) };
  } catch (error) {
    logger.error(
      "Could not read the original of a forked deck",
      "findPublicForkSource",
      error
    );
    return null;
  }
}
