/**
 * The builds of a deck that others may read (I-55 9.1 to 9.4): the only read of a build that is not
 * its owner's.
 *
 * Deck building, Prisma adapter. "Shown" is asked in the query itself, with the filter that lets
 * the reader read the deck. A build that is private, one that was deleted and an address nobody
 * gave are thus the same missing row, answered after the same statements: nothing tells them apart.
 * Until the migration that adds the column is applied, no build is shown.
 *
 * @module deck/builds/prisma-shown-builds
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import {
  PUBLIC_DECK,
  SHARED_DECK,
} from "@/lib/community/moderation/public-content";
import {
  isMissingColumn,
  isMissingTable,
  noneWhileMissing,
} from "@/lib/db/prisma-errors";
import { buildCardOf } from "./build-rows";
import { SHOWN_WITH_DECK } from "./build-visibility";
import { shownBuildOf, type ResolvedShownBuild } from "./shown-build";
import type { ShownBuildChoice } from "./shown-build-head";
import { storedChangeOf } from "./stored-change";

/** Who reads the deck, and by which right. */
export type DeckReader =
  /** Anyone, while the deck is public. */
  | { readonly kind: "visitor"; readonly deckId: string }
  /** Its owner, who reads there what others would. */
  | {
      readonly kind: "owner";
      readonly deckId: string;
      readonly userId: string;
    }
  /** Whoever holds the share link, while it works. */
  | { readonly kind: "link"; readonly token: string };

/** The Prisma client member these reads call. */
type ShownBuildsClient = Pick<PrismaClient, "deckBuild">;

/** The deck, when this reader may read it. A moderator's decision closes it to all but its owner. */
function deckFor(reader: DeckReader): Prisma.DeckWhereInput {
  switch (reader.kind) {
    case "visitor":
      return { id: reader.deckId, ...PUBLIC_DECK };
    case "owner":
      return { id: reader.deckId, userId: reader.userId };
    case "link":
      return { shareToken: reader.token, ...SHARED_DECK };
    default: {
      const unknown: never = reader;
      return unknown;
    }
  }
}

const shownTo = (reader: DeckReader) => ({
  deck: deckFor(reader),
  visibility: SHOWN_WITH_DECK,
});

const isNotThereYet = (error: unknown): boolean =>
  isMissingColumn(error) || isMissingTable(error);

/** @returns the builds the owner shows, in the owner's order */
export const findShownBuilds = (
  client: ShownBuildsClient,
  reader: DeckReader
): Promise<readonly ShownBuildChoice[]> =>
  noneWhileMissing(
    isNotThereYet,
    client.deckBuild.findMany({
      where: shownTo(reader),
      select: { slug: true, name: true },
      orderBy: { position: "asc" },
    })
  );

/** @returns null when the deck shows this reader no build at this address */
export async function findShownBuild(
  client: ShownBuildsClient,
  reader: DeckReader,
  slug: string
): Promise<ResolvedShownBuild | null> {
  const [row] = await noneWhileMissing(
    isNotThereYet,
    client.deckBuild.findMany({
      where: { slug, ...shownTo(reader) },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        targetBracket: true,
        changes: { orderBy: { position: "asc" } },
        deck: { select: { cards: { omit: { notes: true } } } },
      },
      take: 1,
    })
  );
  if (!row) return null;
  const { deck, changes, ...details } = row;
  return shownBuildOf({
    ...details,
    main: deck.cards.map(buildCardOf),
    changes: changes.map(storedChangeOf),
  });
}

/**
 * The build a public deck was forked from (9.5), as its owner names it today. The fork keeps no copy
 * of the name, so a build hidden or deleted since is credited no more.
 *
 * @param forkId - the forked deck
 * @param sourceId - the deck it was forked from
 * @returns null for a fork of the main build, or of a build that visitors cannot read now
 */
export async function findForkedBuild(
  client: ShownBuildsClient,
  forkId: string,
  sourceId: string
): Promise<ShownBuildChoice | null> {
  const [build] = await noneWhileMissing(
    isNotThereYet,
    client.deckBuild.findMany({
      where: {
        forks: { some: { deckId: forkId } },
        ...shownTo({ kind: "visitor", deckId: sourceId }),
      },
      select: { slug: true, name: true },
      take: 1,
    })
  );
  return build ?? null;
}
