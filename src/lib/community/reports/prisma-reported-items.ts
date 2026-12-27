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
import { commentAnchorOf, reviewAnchorOf } from "./item-anchor";
import type {
  ReportedItem,
  ReportTarget,
  ReportTargetType,
} from "./report-contract";

/** The tables the items are in. */
type ItemTables = Pick<
  PrismaClient,
  "deck" | "deckComment" | "deckRating" | "user" | "cardPackage"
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

/** Reads every row the targets need, one query a table. */
async function readRows(tables: ItemTables, targets: readonly ReportTarget[]) {
  const [comments, reviews, packages] = await Promise.all([
    tables.deckComment.findMany({
      where: { id: { in: idsOf(targets, "comment") } },
      select: { id: true, body: true, userId: true, deckId: true },
    }),
    tables.deckRating.findMany({
      where: { id: { in: idsOf(targets, "review") } },
      select: { id: true, title: true, body: true, userId: true, deckId: true },
    }),
    tables.cardPackage.findMany({
      where: { id: { in: idsOf(targets, "package") } },
      select: {
        id: true,
        name: true,
        description: true,
        authorId: true,
        isPublic: true,
      },
    }),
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
  ];
  const users = await tables.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, username: true, name: true },
  });
  return {
    comments: byId(comments),
    reviews: byId(reviews),
    packages: byId(packages),
    decks: byId(decks),
    users: byId(users),
  };
}

type ItemRows = Awaited<ReturnType<typeof readRows>>;

function usernameOf(rows: ItemRows, userId: string | null): string | null {
  return userId === null ? null : (rows.users.get(userId)?.username ?? null);
}

/**
 * A text on a deck's page. Its words stay readable here when the deck is
 * private now: the deck's owner still meets them, and may have reported them.
 */
function describeOnDeck(
  rows: ItemRows,
  written: { readonly userId: string; readonly deckId: string },
  { text, anchor }: { readonly text: string | null; readonly anchor: string }
): ReportedItem | null {
  const deck = rows.decks.get(written.deckId);
  if (!deck) return null;
  return {
    name: deck.name,
    text: excerptOf(text),
    author: usernameOf(rows, written.userId),
    path: deck.isPublic ? `/deck/${deck.id}#${anchor}` : null,
    isPublic: deck.isPublic,
  };
}

/** How each kind of item is described; null for one that was deleted. */
const DESCRIBE: Readonly<
  Record<ReportTargetType, (rows: ItemRows, id: string) => ReportedItem | null>
> = {
  deck(rows, id) {
    const deck = rows.decks.get(id);
    if (!deck) return null;
    return {
      name: deck.name,
      text: deck.isPublic ? excerptOf(deck.description) : null,
      author: usernameOf(rows, deck.userId),
      path: deck.isPublic ? `/deck/${id}` : null,
      isPublic: deck.isPublic,
    };
  },
  shareLink(rows, id) {
    const deck = rows.decks.get(id);
    if (!deck) return null;
    const isPublic = deck.shareEnabled && deck.shareToken !== null;
    return {
      name: deck.name,
      text: null,
      author: usernameOf(rows, deck.userId),
      path: isPublic ? `/share/${deck.shareToken}` : null,
      isPublic,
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
    return {
      name: user.name ?? user.username ?? "",
      text: null,
      author: user.username,
      path: user.username === null ? null : `/u/${user.username}`,
      isPublic: user.username !== null,
    };
  },
  package(rows, id) {
    const cardPackage = rows.packages.get(id);
    if (!cardPackage) return null;
    return {
      name: cardPackage.name,
      text: cardPackage.isPublic ? excerptOf(cardPackage.description) : null,
      author: usernameOf(rows, cardPackage.authorId),
      // A package is listed inside the builder and has no page.
      path: null,
      isPublic: cardPackage.isPublic,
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
): Promise<(target: ReportTarget) => ReportedItem | null> {
  const rows = await readRows(tables, targets);
  return ({ type, id }) => DESCRIBE[type](rows, id);
}
