/**
 * The printings of a wanted list, through the shared card cache and Scryfall (I-56 slice 1).
 *
 * Collection context, server adapter of `wanted-printings.ts`. A page of the list costs one Scryfall
 * request at most, and none for the printings read that day.
 *
 * @module collection/wanted/scryfall-printings
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { readPinnedCards } from "@/lib/printing/pinned-cards";
import { cardCacheRowKey } from "@/lib/scryfall/shared-cache-keys";
import { printingOfCard } from "./printing-of-card";
import type { WantedPrintings } from "./wanted-printings";

/** When the cached copies were read. A card the cache had no room for was read just now. */
async function readingDates(
  ids: readonly string[]
): Promise<(id: string) => Date> {
  const rows = await prisma.cardCache.findMany({
    where: { scryfallId: { in: ids.map(cardCacheRowKey) } },
    select: { scryfallId: true, cachedAt: true },
  });
  const dates = new Map(rows.map((row) => [row.scryfallId, row.cachedAt]));
  const now = new Date();
  return (id) => dates.get(cardCacheRowKey(id)) ?? now;
}

export const scryfallPrintings: WantedPrintings = {
  async read(asked) {
    const ids = [...new Set(asked)];
    if (ids.length === 0) return () => ({ facts: { state: "unknown" } });
    const cardOf = await readPinnedCards(ids);
    const dateOf = await readingDates(ids);
    return (id) => {
      const read = cardOf(id);
      return read.state === "served"
        ? printingOfCard(read.card, dateOf(id))
        : { facts: { state: read.state } };
    };
  },
};
