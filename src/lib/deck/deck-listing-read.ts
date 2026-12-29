/**
 * The shape a deck takes in the library listing, shared by every read that
 * lists a player's own decks: `GET /api/decks` and the card search of
 * `GET /api/decks/search`.
 *
 * Deck-building context, Prisma adapter. The listing is lightweight on
 * purpose: the command zone only (commander, partner, companion), the row
 * count the store tells a listing stub by (`isDeckStub`) and the card count
 * the deck list shows. One shape means the library renders a searched deck
 * exactly as it renders a listed one.
 * Not responsible for: which decks are listed, their order or the session.
 *
 * @module deck/deck-listing-read
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { listedBuilds } from "@/lib/deck/builds/listed-builds";
import { prismaDeckBuildStore } from "@/lib/deck/builds/prisma-deck-build-store";
import { countDeckCardCopies } from "@/lib/deck/prisma-deck-card-copies";
import type { ListedBuilds } from "@/lib/deck/types";
import { logger } from "@/lib/logger";
import {
  withCurrentCommanderStatus,
  type StoredCardStatus,
} from "@/modules/format-rules";

/**
 * The relations a listed deck carries: its command-zone rows, at most three
 * (commander, partner, companion), and its row count.
 */
export const DECK_LISTING_INCLUDE = {
  cards: {
    where: {
      OR: [
        { isCommander: true },
        { isPartner: true },
        { category: "companion" },
      ],
    },
    select: {
      id: true,
      scryfallId: true,
      name: true,
      manaCost: true,
      cmc: true,
      typeLine: true,
      oracleText: true,
      colorIdentity: true,
      isGameChanger: true,
      isBanned: true,
      price: true,
      priceEur: true,
      imageUri: true,
      artCropUri: true,
      category: true,
      isCommander: true,
      isPartner: true,
      power: true,
      toughness: true,
      quantity: true,
      notes: true,
      zone: true,
    },
    distinct: ["scryfallId", "isCommander", "isPartner"],
    take: 3,
  },
  _count: { select: { cards: true } },
} satisfies Prisma.DeckInclude;

/** What a page of the listing must carry to be answered. */
interface ListingRow {
  readonly id: string;
  readonly userId: string | null;
  readonly format: string;
  readonly cards: readonly StoredCardStatus[];
}

/**
 * A page of the listing as it is answered.
 *
 * Adds each deck's card count, as the editor counts it: one grouped query for
 * the page, never one per deck. `_count.cards` stays the row count the store
 * tells a listing stub by (`isDeckStub`); `cardCopyCount` is the count the
 * deck list shows. Each command-zone card carries its Game Changer and banned
 * status as the rules stand today, as the opened deck shows it (I-48 slice 2).
 * A deck with a build besides its main one says how many and their brackets (I-55 6.5).
 *
 * @param decks - the page of decks, read with {@link DECK_LISTING_INCLUDE}
 * @returns the same decks, in the same order
 */
export async function toDeckListing<D extends ListingRow>(decks: readonly D[]) {
  const ids = decks.map((deck) => deck.id);
  const [copies, builds] = await Promise.all([
    countDeckCardCopies(prisma, ids),
    buildsOf(decks[0]?.userId ?? null, ids),
  ]);
  return decks.map((deck) => ({
    ...withCurrentCommanderStatus<D["cards"][number], D>(deck),
    cardCopyCount: copies.get(deck.id) ?? 0,
    builds: builds.get(deck.id),
  }));
}

const buildStore = prismaDeckBuildStore(prisma);

/** The builds of the page's decks. The list is worth more than they are: it stands without them. */
async function buildsOf(
  userId: string | null,
  deckIds: readonly string[]
): Promise<ReadonlyMap<string, ListedBuilds>> {
  if (userId === null) return new Map();
  try {
    return await listedBuilds(userId, deckIds, buildStore);
  } catch (error) {
    logger.warn("The builds were left out of the deck list", "decks", error);
    return new Map();
  }
}
