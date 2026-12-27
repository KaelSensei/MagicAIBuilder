/**
 * Who made the page an oEmbed address names: one read of the author's name and
 * username, and of nothing else.
 *
 * `/oembed` answers anyone, signed out, so what this reads is what it can leak.
 * A private deck and a missing one are the same null: the filter is in the
 * query, so no row of a private deck ever reaches the server's memory.
 *
 * @module seo/link-author
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import {
  PUBLIC_DECK,
  PUBLIC_NAME_SELECT,
  PUBLIC_PROFILE,
  publicNameOf,
} from "@/lib/community/moderation/public-content";
import { usernameFilter } from "@/lib/social/username-filter";
import type { OembedTarget } from "./oembed";

/** The account columns an author line is written from. */
export interface LinkAuthor {
  readonly name: string | null;
  readonly username: string | null;
}

/**
 * Finds the author of a page.
 *
 * @returns The author, with neither name nor username when the deck has no
 *   owner; null when the deck is private or missing, or no account carries the
 *   username.
 */
export type LinkAuthorLookup = (
  target: OembedTarget
) => Promise<LinkAuthor | null>;

const NO_OWNER: LinkAuthor = { name: null, username: null };

async function findDeckAuthor(
  client: PrismaClient,
  id: string
): Promise<LinkAuthor | null> {
  const deck = await client.deck.findUnique({
    where: { id, ...PUBLIC_DECK },
    select: { user: { select: PUBLIC_NAME_SELECT } },
  });
  if (deck === null) return null;
  return deck.user === null ? NO_OWNER : publicNameOf(deck.user);
}

/** Matched in any casing, as the profile page matches: `/u/Kael` is `/u/kael`. */
async function findPlayer(
  client: PrismaClient,
  username: string
): Promise<LinkAuthor | null> {
  const player = await client.user.findFirst({
    where: { username: usernameFilter(username), ...PUBLIC_PROFILE },
    select: PUBLIC_NAME_SELECT,
  });
  return player && publicNameOf(player);
}

/**
 * The lookup over `client`.
 *
 * @param client - the Prisma client to run on; the shared one in production, a
 *   `stubPrisma` in tests
 */
export function prismaLinkAuthorLookup(client: PrismaClient): LinkAuthorLookup {
  return (target) => {
    switch (target.kind) {
      case "deck":
        return findDeckAuthor(client, target.id);
      case "profile":
        return findPlayer(client, target.username);
      default: {
        const unreachable: never = target;
        return unreachable;
      }
    }
  };
}
