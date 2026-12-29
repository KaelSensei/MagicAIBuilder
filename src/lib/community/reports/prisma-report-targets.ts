/**
 * The reported items over the community tables: finds the one a reader named,
 * and describes stored ones for a moderator (`prisma-reported-items.ts`).
 *
 * Community context, reports. Implements `ReportTargets`.
 *
 * @module community/reports/prisma-report-targets
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import {
  isHidden,
  publicVisibilityOf,
  SHARED_DECK,
} from "@/lib/community/moderation/public-content";
import { SHARED_BY_LINK } from "@/lib/collection/wanted/gifts/prisma-gift-settings-store";
import type { ReportTarget } from "./report-contract";
import {
  targetKey,
  type DescribedItem,
  type FoundTarget,
  type ReportTargets,
} from "./report-ports";
import { readItemDescriber } from "./prisma-reported-items";
import type { ReportTargetFacts } from "./report-rules";

/** The tables the items are in. */
type TargetTables = Pick<
  PrismaClient,
  | "deck"
  | "deckComment"
  | "deckRating"
  | "user"
  | "cardPackage"
  | "wishlistSettings"
>;

const DECK_FACTS = {
  userId: true,
  isPublic: true,
  shareEnabled: true,
  moderationState: true,
} as const;

/** The item, and what the rules read about it. */
async function findFacts(
  tables: TargetTables,
  { type, id }: ReportTarget
): Promise<{ readonly id: string; readonly facts: ReportTargetFacts } | null> {
  switch (type) {
    case "deck": {
      const deck = await tables.deck.findUnique({
        where: { id },
        select: DECK_FACTS,
      });
      return (
        deck && {
          id,
          facts: {
            authorId: deck.userId,
            isPublic: publicVisibilityOf(deck).isPublic,
            alsoSeenBy: null,
          },
        }
      );
    }
    case "shareLink":
      return findSharedDeckFacts(tables, id);
    case "wishlist":
      return findWishlistFacts(tables, id);
    case "comment":
      return onDeck(
        tables,
        id,
        await tables.deckComment.findUnique({
          where: { id },
          select: { userId: true, deckId: true, moderationState: true },
        })
      );
    case "review": {
      const rating = await tables.deckRating.findUnique({
        where: { id },
        select: {
          userId: true,
          deckId: true,
          title: true,
          moderationState: true,
        },
      });
      // A rating with no title is stars alone: nothing is written there.
      return onDeck(tables, id, rating?.title == null ? null : rating);
    }
    case "profile":
      return findProfileFacts(tables, id);
    case "package": {
      const cardPackage = await tables.cardPackage.findUnique({
        where: { id },
        select: { authorId: true, isPublic: true, moderationState: true },
      });
      return (
        cardPackage && {
          id,
          facts: {
            authorId: cardPackage.authorId,
            isPublic: cardPackage.isPublic && !isHidden(cardPackage),
            alsoSeenBy: null,
          },
        }
      );
    }
    default: {
      const unreachable: never = type;
      return unreachable;
    }
  }
}

/** The deck behind a share link's token, known by the deck's id from then on. */
async function findSharedDeckFacts(tables: TargetTables, token: string) {
  const deck = await tables.deck.findUnique({
    where: { shareToken: token, ...SHARED_DECK },
    select: { id: true, userId: true },
  });
  // The link itself opens the deck, public or private (`canViewDeck`, rule 5).
  return (
    deck && {
      id: deck.id,
      facts: { authorId: deck.userId, isPublic: true, alsoSeenBy: null },
    }
  );
}

/** The wanted list behind a gift link's token, known by the id of its settings from then on. */
async function findWishlistFacts(tables: TargetTables, token: string) {
  const list = await tables.wishlistSettings.findUnique({
    where: { shareToken: token, ...SHARED_BY_LINK },
    select: { id: true, userId: true },
  });
  return (
    list && {
      id: list.id,
      facts: { authorId: list.userId, isPublic: true, alsoSeenBy: null },
    }
  );
}

/** A player with a public page, unless it is hidden. */
async function findProfileFacts(tables: TargetTables, id: string) {
  const user = await tables.user.findUnique({
    where: { id },
    select: { username: true, moderationState: true },
  });
  return (
    user && {
      id,
      facts: {
        authorId: id,
        isPublic: user.username !== null && !isHidden(user),
        alsoSeenBy: null,
      },
    }
  );
}

/** A comment or a review: whoever sees its deck sees it, unless it is hidden. */
async function onDeck(
  tables: TargetTables,
  id: string,
  row: {
    readonly userId: string;
    readonly deckId: string;
    readonly moderationState: string;
  } | null
) {
  if (!row) return null;
  const deck = await tables.deck.findUnique({
    where: { id: row.deckId },
    select: DECK_FACTS,
  });
  const hidden = isHidden(row);
  return (
    deck && {
      id,
      facts: {
        authorId: row.userId,
        isPublic: !hidden && publicVisibilityOf(deck).isPublic,
        alsoSeenBy: hidden ? null : deck.userId,
      },
    }
  );
}

/**
 * The reported items over `tables`.
 *
 * @param tables - the Prisma client; the shared one in production
 */
export function prismaReportTargets(tables: TargetTables): ReportTargets {
  return {
    async find(named): Promise<FoundTarget | null> {
      const found = await findFacts(tables, named);
      return (
        found && {
          target: { type: named.type, id: found.id },
          facts: found.facts,
        }
      );
    },
    async describe(targets) {
      const itemOf = await readItemDescriber(tables, targets);
      return new Map(
        targets.flatMap((target): readonly [string, DescribedItem][] => {
          const item = itemOf(target);
          return item ? [[targetKey(target), item]] : [];
        })
      );
    },
  };
}
