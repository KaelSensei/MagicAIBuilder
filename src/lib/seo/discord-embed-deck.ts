/**
 * One read of a public deck for its Discord component embed, and of nothing
 * else. A private deck and a missing one are the same null: the filter is in
 * the query, so no row of a private deck reaches the server's memory.
 *
 * @module seo/discord-embed-deck
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import {
  PUBLIC_DECK,
  publicNameOf,
} from "@/lib/community/moderation/public-content";
import {
  DISCORD_EMBED_DECK_SELECT,
  type DiscordEmbedDeckRow,
} from "./discord-embed-response";

/**
 * The public deck `id` names, or null when it is private or missing.
 *
 * @param client - the Prisma client to run on
 * @throws whatever the database throws, for the route to answer 500
 */
export async function findDiscordEmbedDeck(
  client: PrismaClient,
  id: string
): Promise<DiscordEmbedDeckRow | null> {
  const deck = await client.deck.findUnique({
    where: { id, ...PUBLIC_DECK },
    select: DISCORD_EMBED_DECK_SELECT,
  });
  return deck && { ...deck, user: deck.user && publicNameOf(deck.user) };
}
