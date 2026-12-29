/**
 * A deck as others read it on one of its builds (I-55 9.2, 9.3): the deck, the builds its owner
 * shows, and the cards of the one the address names.
 *
 * Deck building, server only, shared by the public deck page and the share link. A build is read
 * only when its address is among those shown, so a private build, a deleted one and an address
 * nobody gave cost the same reads and get the same answer. Not responsible for who may read the
 * deck: the caller found it, and `prisma-shown-builds.ts` asks again with the same filter.
 *
 * @module deck/deck-on-build
 */
import "server-only";
import {
  findForkedBuild,
  findShownBuild,
  findShownBuilds,
  type DeckReader,
} from "@/lib/deck/builds/prisma-shown-builds";
import {
  onShownBuild,
  publicCardsOf,
  type ResolvedShownBuild,
} from "@/lib/deck/builds/shown-build";
import type {
  DeckWithShownBuilds,
  ShownBuildChoice,
} from "@/lib/deck/builds/shown-build-head";
import { prisma } from "@/lib/db/prisma";
import type { PublicDeck } from "@/lib/deck/public-deck";
import { logger } from "@/lib/logger";

/** A deck on the build asked for. */
export interface DeckOnBuild<Deck> {
  /** The deck on its main build, for what a page says of the deck itself. */
  readonly main: Deck;
  /** On the main build when none was asked for, and when the one asked for is not shown. */
  readonly deck: Deck;
  /** Whether a build was asked for that the deck does not show. Why is never told. */
  readonly isBuildMissing: boolean;
}

/**
 * The builds of a deck's choice, as the deck carries them. Never rejects: the deck is worth more
 * than the choice, so a failed read is logged and offers no build.
 */
export async function shownBuildsOf(
  reader: DeckReader
): Promise<Pick<DeckWithShownBuilds, "builds">> {
  try {
    const builds = await findShownBuilds(prisma, reader);
    return builds.length > 0 ? { builds } : {};
  } catch (error) {
    logger.error("Could not read the builds of a deck", "shownBuildsOf", error);
    return {};
  }
}

/** The build an address names, and how this reader reads it. */
interface BuildAskedFor<Deck> {
  /** Unchecked; null for the main build. */
  readonly slug: string | null;
  /** Reads a build the deck shows. */
  readonly read: (slug: string) => ReturnType<typeof findShownBuild>;
  /** Puts the build's cards in the deck, narrowed to the reader's columns. */
  readonly onBuild: (deck: Deck, build: ResolvedShownBuild) => Deck;
}

/**
 * @param deck - the deck on its main build, with its choice of builds
 * @throws whatever `read` throws
 */
export async function deckOnBuild<Deck extends DeckWithShownBuilds>(
  deck: Deck,
  { slug, read, onBuild }: BuildAskedFor<Deck>
): Promise<DeckOnBuild<Deck>> {
  if (slug === null) return { deck, main: deck, isBuildMissing: false };
  const isShown = deck.builds?.some((build) => build.slug === slug) ?? false;
  const build = isShown ? await read(slug) : null;
  return build
    ? { deck: onBuild(deck, build), main: deck, isBuildMissing: false }
    : { deck, main: deck, isBuildMissing: true };
}

/**
 * A deck found for this viewer, on the build the address names, with the builds its owner shows. Its
 * owner reads there what others would: a private build is in the builder only.
 *
 * @param viewerId - who asks; null for a visitor without an account
 * @throws whatever Prisma throws when a build the deck shows cannot be read
 */
export async function viewerDeckOnBuild(
  deck: PublicDeck,
  viewerId: string | null,
  slug: string | null
): Promise<DeckOnBuild<PublicDeck>> {
  const { id: deckId, isOwner } = deck;
  const reader: DeckReader =
    isOwner && viewerId !== null
      ? { kind: "owner", deckId, userId: viewerId }
      : { kind: "visitor", deckId };
  return deckOnBuild(
    { ...deck, ...(await shownBuildsOf(reader)) },
    {
      slug,
      read: (shown) => findShownBuild(prisma, reader, shown),
      onBuild: (main, build) => onShownBuild(main, build, publicCardsOf),
    }
  );
}

/** What a deck's page reads of its query. */
export interface BuildQuery {
  readonly build?: string | string[];
}

/** The `?build=` of an address: null for the main build. Of several, the first counts. */
export function buildAskedFor(
  parameter: string | readonly string[] | null | undefined
): string | null {
  const [first] =
    typeof parameter === "string" ? [parameter] : (parameter ?? []);
  return first || null;
}

/**
 * The build a fork credits, beside its public original (I-55 9.5). Never rejects: the credit is one
 * line of the page, so a failed read is logged and names the deck alone.
 */
export async function creditedBuildOf(
  forkId: string,
  sourceId: string | null
): Promise<ShownBuildChoice | null> {
  if (sourceId === null) return null;
  try {
    return await findForkedBuild(prisma, forkId, sourceId);
  } catch (error) {
    logger.error(
      "Could not read the build of a fork",
      "creditedBuildOf",
      error
    );
    return null;
  }
}
