/**
 * What the moderators' queue shows of each reported item: its name, its words,
 * its author and the page to open, read from the community tables.
 *
 * Community context, reports. An item's address is built here from what is
 * stored now, never taken from the browser and never kept with the report: a
 * username changes, and a share link's token opens its deck.
 *
 * @module community/reports/prisma-reported-items
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { isHidden } from "@/lib/community/moderation/public-content";
import type { DescribedItem } from "./report-ports";
import { commentAnchorOf, reviewAnchorOf } from "./item-anchor";
import { playerLabelOf } from "./player-label";
import type {
  ReportedItem,
  ReportTarget,
  ReportTargetType,
} from "./report-contract";

/** The tables the items are in. */
type ItemTables = Pick<
  PrismaClient,
  | "deck"
  | "deckComment"
  | "deckRating"
  | "user"
  | "cardPackage"
  | "wishlistSettings"
>;

/** How much of a long text the queue shows; a primer can fill pages. */
const EXCERPT_LENGTH = 600;

const DECK_ITEM = {
  id: true,
  name: true,
  description: true,
  userId: true,
  isPublic: true,
  shareEnabled: true,
  shareToken: true,
  moderationState: true,
} as const;

/** The ids of the targets of one kind. */
function idsOf(targets: readonly ReportTarget[], type: ReportTargetType) {
  return targets.flatMap((target) => (target.type === type ? target.id : []));
}

function excerptOf(text: string | null): string | null {
  const trimmed = text?.trim() ?? "";
  if (trimmed === "") return null;
  return trimmed.length > EXCERPT_LENGTH
    ? `${trimmed.slice(0, EXCERPT_LENGTH)}…`
    : trimmed;
}

/** The rows by id, for one lookup a target. */
function byId<Row extends { readonly id: string }>(
  rows: readonly Row[]
): ReadonlyMap<string, Row> {
  return new Map(rows.map((row) => [row.id, row]));
}

/**
 * The gift settings of the reported wishlists. Not asked without one: the queue has to open while
 * their table waits for its migration (I-56 slice 3).
 */
async function readWishlists(
  tables: ItemTables,
  targets: readonly ReportTarget[]
) {
  const ids = idsOf(targets, "wishlist");
  if (ids.length === 0) return [];
  return tables.wishlistSettings.findMany({
    where: { id: { in: ids } },
    select: { id: true, userId: true, shareToken: true },
  });
}

/** Reads every row the targets need, one query a table. */
async function readRows(tables: ItemTables, targets: readonly ReportTarget[]) {
  const [comments, reviews, packages, wishlists] = await Promise.all([
    tables.deckComment.findMany({
      where: { id: { in: idsOf(targets, "comment") } },
      select: {
        id: true,
        body: true,
        userId: true,
        deckId: true,
        moderationState: true,
      },
    }),
    tables.deckRating.findMany({
      where: { id: { in: idsOf(targets, "review") } },
      select: {
        id: true,
        title: true,
        body: true,
        userId: true,
        deckId: true,
        moderationState: true,
      },
    }),
    tables.cardPackage.findMany({
      where: { id: { in: idsOf(targets, "package") } },
      select: {
        id: true,
        name: true,
        description: true,
        authorId: true,
        isPublic: true,
        moderationState: true,
      },
    }),
    readWishlists(tables, targets),
  ]);
  const deckIds = [
    ...idsOf(targets, "deck"),
    ...idsOf(targets, "shareLink"),
    ...comments.map(({ deckId }) => deckId),
    ...reviews.map(({ deckId }) => deckId),
  ];
  const decks = await tables.deck.findMany({
    where: { id: { in: deckIds } },
    select: DECK_ITEM,
  });
  const userIds = [
    ...idsOf(targets, "profile"),
    ...comments.map(({ userId }) => userId),
    ...reviews.map(({ userId }) => userId),
    ...packages.map(({ authorId }) => authorId),
    ...decks.flatMap(({ userId }) => userId ?? []),
    ...wishlists.map(({ userId }) => userId),
  ];
  const users = await tables.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, username: true, name: true, moderationState: true },
  });
  return {
    comments: byId(comments),
    reviews: byId(reviews),
    packages: byId(packages),
    wishlists: byId(wishlists),
    decks: byId(decks),
    users: byId(users),
  };
}

type ItemRows = Awaited<ReturnType<typeof readRows>>;

/** The author as the item carries them: the username its link needs, and the label. */
function authorOf(
  rows: ItemRows,
  userId: string | null
): Pick<ReportedItem, "author" | "authorLabel"> {
  const user = userId === null ? undefined : rows.users.get(userId);
  return { author: user?.username ?? null, authorLabel: playerLabelOf(user) };
}

/**
 * A text on a deck's page. Its words stay readable here when the deck is
 * private now: the deck's owner still meets them, and may have reported them.
 */
function describeOnDeck(
  rows: ItemRows,
  written: {
    readonly userId: string;
    readonly deckId: string;
    readonly moderationState: string;
  },
  { text, anchor }: { readonly text: string | null; readonly anchor: string }
): DescribedItem | null {
  const deck = rows.decks.get(written.deckId);
  if (!deck) return null;
  const hidden = isHidden(written);
  const isDeckPublic = deck.isPublic && !isHidden(deck);
  return {
    authorId: written.userId,
    item: {
      name: deck.name,
      text: excerptOf(text),
      ...authorOf(rows, written.userId),
      path: isDeckPublic ? `/deck/${deck.id}#${anchor}` : null,
      isPublic: isDeckPublic && !hidden,
      isHidden: hidden,
    },
  };
}

/** How each kind of item is described; null for one that was deleted. */
const DESCRIBE: Readonly<
  Record<ReportTargetType, (rows: ItemRows, id: string) => DescribedItem | null>
> = {
  deck(rows, id) {
    const deck = rows.decks.get(id);
    if (!deck) return null;
    const hidden = isHidden(deck);
    const isPublic = deck.isPublic && !hidden;
    return {
      authorId: deck.userId,
      item: {
        name: deck.name,
        text: deck.isPublic ? excerptOf(deck.description) : null,
        ...authorOf(rows, deck.userId),
        path: isPublic ? `/deck/${id}` : null,
        isPublic,
        isHidden: hidden,
      },
    };
  },
  shareLink(rows, id) {
    const deck = rows.decks.get(id);
    if (!deck) return null;
    const hidden = isHidden(deck);
    const isPublic = deck.shareEnabled && deck.shareToken !== null && !hidden;
    return {
      authorId: deck.userId,
      item: {
        name: deck.name,
        text: null,
        ...authorOf(rows, deck.userId),
        path: isPublic ? `/share/${deck.shareToken}` : null,
        isPublic,
        isHidden: hidden,
      },
    };
  },
  wishlist(rows, id) {
    const list = rows.wishlists.get(id);
    if (!list) return null;
    const isPublic = list.shareToken !== null;
    return {
      authorId: list.userId,
      item: {
        name: "",
        text: null,
        ...authorOf(rows, list.userId),
        path: isPublic ? `/wishlist/${list.shareToken}` : null,
        isPublic,
        isHidden: false,
      },
    };
  },
  comment(rows, id) {
    const comment = rows.comments.get(id);
    if (!comment) return null;
    return describeOnDeck(rows, comment, {
      text: comment.body,
      anchor: commentAnchorOf(id),
    });
  },
  review(rows, id) {
    const review = rows.reviews.get(id);
    if (!review) return null;
    return describeOnDeck(rows, review, {
      text: [review.title, review.body].filter(Boolean).join("\n"),
      anchor: reviewAnchorOf(id),
    });
  },
  profile(rows, id) {
    const user = rows.users.get(id);
    if (!user) return null;
    const hidden = isHidden(user);
    const isPublic = user.username !== null && !hidden;
    return {
      authorId: id,
      item: {
        name: user.name ?? user.username ?? "",
        text: null,
        ...authorOf(rows, id),
        path: isPublic ? `/u/${user.username}` : null,
        isPublic,
        isHidden: hidden,
      },
    };
  },
  package(rows, id) {
    const cardPackage = rows.packages.get(id);
    if (!cardPackage) return null;
    const hidden = isHidden(cardPackage);
    return {
      authorId: cardPackage.authorId,
      item: {
        name: cardPackage.name,
        text: cardPackage.isPublic ? excerptOf(cardPackage.description) : null,
        ...authorOf(rows, cardPackage.authorId),
        // A package is listed inside the builder and has no page.
        path: null,
        isPublic: cardPackage.isPublic && !hidden,
        isHidden: hidden,
      },
    };
  },
};

/**
 * Reads the items of `targets` in one go.
 *
 * @returns what describes each of them, or null for one that was deleted
 */
export async function readItemDescriber(
  tables: ItemTables,
  targets: readonly ReportTarget[]
): Promise<(target: ReportTarget) => DescribedItem | null> {
  const rows = await readRows(tables, targets);
  return ({ type, id }) => DESCRIBE[type](rows, id);
}
