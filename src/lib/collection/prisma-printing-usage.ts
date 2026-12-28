/**
 * Which of a player's decks use one printing, read from PostgreSQL: the dialog "Decks using…" of
 * the collection.
 *
 * Collection context, infrastructure. Two statements for a player without builds; the whole rows of
 * a deck are read only for the decks that have one, since a build changes the main build by card
 * name, not by printing.
 *
 * @module collection/prisma-printing-usage
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { readCountedBuilds } from "@/lib/deck/builds/prisma-counted-builds";
import { usageInBuilds, type PrintingUsage } from "./printing-usage";

/** The Prisma client members this read calls. */
type PrintingUsageClient = Pick<
  PrismaClient,
  "deckCard" | "deck" | "deckBuild"
>;

/**
 * @param player.userId - the signed-in player: every statement filters on this id
 * @param player.scryfallId - the exact printing, not the card's name
 * @returns the decks without builds first, one entry a row; then those with builds, one a zone
 */
export async function readPrintingUsage(
  client: PrintingUsageClient,
  {
    userId,
    scryfallId,
  }: { readonly userId: string; readonly scryfallId: string }
): Promise<readonly PrintingUsage[]> {
  const [rows, counted] = await Promise.all([
    client.deckCard.findMany({
      where: { scryfallId, deck: { userId } },
      select: {
        deckId: true,
        quantity: true,
        zone: true,
        deck: { select: { name: true } },
      },
    }),
    readCountedBuilds(client, userId, null),
  ]);
  const builds = Map.groupBy(counted, ({ deckId }) => deckId);
  const alone = rows
    .filter(({ deckId }) => !builds.has(deckId))
    .map(({ deck, ...row }) => ({ ...row, deckName: deck.name }));
  if (builds.size === 0) return alone;
  const decks = await client.deck.findMany({
    where: { userId, id: { in: [...builds.keys()] } },
    select: {
      id: true,
      name: true,
      cards: {
        select: {
          name: true,
          scryfallId: true,
          quantity: true,
          zone: true,
          isCommander: true,
          isPartner: true,
          category: true,
        },
      },
    },
  });
  return [
    ...alone,
    ...decks.flatMap((deck) =>
      usageInBuilds({ ...deck, builds: builds.get(deck.id) ?? [] }, scryfallId)
    ),
  ];
}
