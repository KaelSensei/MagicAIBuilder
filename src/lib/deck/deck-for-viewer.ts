/**
 * Reads one deck as a given viewer may see it.
 *
 * Who may see what is decided by the deck visibility policy
 * (`canViewDeck` in `@/lib/community/deck-visibility-policy`), applied here
 * through `decideDeckView`. This module owns the two shapes: the owner gets
 * their whole deck, public or private, except its share token and its theme; a reader gets
 * a public deck through the {@link PUBLIC_DECK_SELECT} allowlist. A private or
 * missing deck yields null either way, so a stranger cannot tell a private
 * deck from a missing one. Both shapes carry the deck's two stored dates as
 * ISO strings, the form JSON gives them, so the page and the API agree.
 *
 * Shared by `GET /api/deck/[id]` and the public deck page (`/deck/[id]`), so
 * the page reads the database in-process instead of calling the app's own API
 * over HTTP.
 *
 * @module deck/deck-for-viewer
 */
import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { logger } from "@/lib/logger";
import { withCurrentCommanderStatus } from "@/modules/format-rules";
import {
  HIDDEN,
  isHidden,
  PUBLIC_DECK,
  publicAuthorOf,
} from "@/lib/community/moderation/public-content";
import { decideDeckView } from "@/lib/community/visible-deck";
import type {
  DeckDatesAsIso,
  PublicDeck,
  PublicDeckAuthor,
} from "@/lib/deck/public-deck";
import {
  PUBLIC_DECK_AUTHOR_SELECT,
  PUBLIC_DECK_SELECT,
} from "@/lib/deck/public-deck-select";

/** A row with the deck's two stored dates, as Prisma reads them. */
interface StoredDeckDates {
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** `row` with its stored dates as ISO strings; every other field unchanged. */
function withIsoDates<Row extends StoredDeckDates>(
  row: Row
): Omit<Row, keyof DeckDatesAsIso> & DeckDatesAsIso {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * The owner's deck, whole except for its share token and its theme, which the
 * public page shows to no one yet, its owner included (I-102 requirement 7.1).
 */
function findOwnedDeck(id: string) {
  return prisma.deck.findUnique({
    where: { id },
    omit: { shareToken: true, theme: true },
    include: { cards: true, user: { select: PUBLIC_DECK_AUTHOR_SELECT } },
  });
}

/**
 * A public deck, read through the public allowlist only.
 *
 * The `PUBLIC_DECK` filter is not the rule, which the policy already applied: it
 * closes the window between the facts read and this one, so a deck its owner
 * made private or a moderator hid in the meantime is not served through the public allowlist.
 */
function findPublicDeck(id: string) {
  return prisma.deck.findUnique({
    where: { id, ...PUBLIC_DECK },
    select: PUBLIC_DECK_SELECT,
  });
}

/** The deck's author, without a name while a moderator hides their profile. */
function shownAuthorOf<Row extends { readonly user: StoredAuthor | null }>(
  row: Row
): Omit<Row, "user"> & { readonly user: PublicDeckAuthor | null } {
  const { user } = row;
  return { ...row, user: user && { id: user.id, ...publicAuthorOf(user) } };
}

/** The author as {@link PUBLIC_DECK_AUTHOR_SELECT} reads them. */
type StoredAuthor = Prisma.UserGetPayload<{
  select: typeof PUBLIC_DECK_AUTHOR_SELECT;
}>;

/**
 * Whether the copied name of a fork's original must go: the original, or its
 * author's profile, is hidden. A copy keeps the names as they were when it was
 * made, so it would go on printing what a moderator hid.
 *
 * Never rejects: the credit is one line of the page, so a failed read is logged
 * and leaves the copied name, as `forkCreditOf` does for an unreadable original.
 */
async function isForkSourceHidden(sourceId: string | null): Promise<boolean> {
  if (sourceId === null) return false;
  try {
    const hidden = await prisma.deck.findFirst({
      where: {
        id: sourceId,
        OR: [
          { moderationState: HIDDEN },
          { user: { moderationState: HIDDEN } },
        ],
      },
      select: { id: true },
    });
    return hidden !== null;
  } catch (error) {
    logger.error(
      "Could not read whether the original of a forked deck is hidden",
      "isForkSourceHidden",
      error
    );
    return false;
  }
}

/** The public deck a reader receives, or null when it is no longer one. */
async function readPublicDeck(id: string): Promise<PublicDeck | null> {
  const row = await findPublicDeck(id);
  if (!row) return null;
  const deck = shownAuthorOf(withIsoDates(withCurrentCommanderStatus(row)));
  const credit = (await isForkSourceHidden(deck.forkedFromDeckId))
    ? { forkedFromDeckName: null, forkedFromUserName: null }
    : {};
  return { ...deck, ...credit, isOwner: false };
}

/** The owner's whole deck, dates as ISO strings, flagged as theirs. */
type OwnedDeckView = Omit<
  NonNullable<Awaited<ReturnType<typeof findOwnedDeck>>>,
  keyof DeckDatesAsIso | "user"
> &
  DeckDatesAsIso & {
    readonly user: PublicDeckAuthor | null;
    readonly isOwner: true;
    readonly isHidden: boolean;
  };

/** What {@link findDeckForViewer} returns: the owner's view or the public one. */
export type DeckForViewer = OwnedDeckView | PublicDeck;

/**
 * Finds a deck as `viewerId` may see it.
 *
 * @param id - the deck id; callers reject malformed ids before calling
 * @param viewerId - the signed-in user's id, or null for a signed-out viewer
 * @returns the owner's whole deck, the public view of a public deck, or null
 *   when the deck is missing or private to someone else
 * @throws whatever Prisma throws when the database is unavailable
 */
export async function findDeckForViewer(
  id: string,
  viewerId: string | null
): Promise<DeckForViewer | null> {
  const decision = await decideDeckView(id, viewerId);
  if (!decision?.allowed) return null;

  switch (decision.view) {
    case "owner": {
      const ownedDeck = await findOwnedDeck(id);
      if (!ownedDeck) return null;
      const deck = withIsoDates(withCurrentCommanderStatus(ownedDeck));
      return {
        ...shownAuthorOf(deck),
        isOwner: true,
        isHidden: isHidden(ownedDeck),
      };
    }
    case "reader":
      return readPublicDeck(id);
    default: {
      const unreachable: never = decision.view;
      return unreachable;
    }
  }
}
