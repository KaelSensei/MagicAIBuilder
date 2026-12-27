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
import type { ReportedItem, ReportTarget } from "./report-contract";
import {
  targetKey,
  type FoundTarget,
  type ReportTargets,
} from "./report-ports";
import { readItemDescriber } from "./prisma-reported-items";
import type { ReportTargetFacts } from "./report-rules";

/** The tables the items are in. */
type TargetTables = Pick<
  PrismaClient,
  "deck" | "deckComment" | "deckRating" | "user" | "cardPackage"
>;

/** The item, and what the rules read about it. */
async function findFacts(
  tables: TargetTables,
  { type, id }: ReportTarget
): Promise<{ readonly id: string; readonly facts: ReportTargetFacts } | null> {
  switch (type) {
    case "deck": {
      const deck = await tables.deck.findUnique({
        where: { id },
        select: { userId: true, isPublic: true },
      });
      return (
        deck && {
          id,
          facts: {
            authorId: deck.userId,
            isPublic: deck.isPublic,
            alsoSeenBy: null,
          },
        }
      );
    }
    case "shareLink": {
      const deck = await tables.deck.findUnique({
        where: { shareToken: id, shareEnabled: true },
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
    case "comment":
      return onDeck(
        tables,
        id,
        await tables.deckComment.findUnique({
          where: { id },
          select: { userId: true, deckId: true },
        })
      );
    case "review": {
      const rating = await tables.deckRating.findUnique({
        where: { id },
        select: { userId: true, deckId: true, title: true },
      });
      // A rating with no title is stars alone: nothing is written there.
      return onDeck(tables, id, rating?.title == null ? null : rating);
    }
    case "profile": {
      const user = await tables.user.findUnique({
        where: { id },
        select: { username: true },
      });
      return (
        user && {
          id,
          facts: {
            authorId: id,
            isPublic: user.username !== null,
            alsoSeenBy: null,
          },
        }
      );
    }
    case "package": {
      const cardPackage = await tables.cardPackage.findUnique({
        where: { id },
        select: { authorId: true, isPublic: true },
      });
      return cardPackage && { id, facts: { ...cardPackage, alsoSeenBy: null } };
    }
    default: {
      const unreachable: never = type;
      return unreachable;
    }
  }
}

/** A comment or a review: whoever sees its deck sees it. */
async function onDeck(
  tables: TargetTables,
  id: string,
  row: { readonly userId: string; readonly deckId: string } | null
) {
  if (!row) return null;
  const deck = await tables.deck.findUnique({
    where: { id: row.deckId },
    select: { userId: true, isPublic: true },
  });
  return (
    deck && {
      id,
      facts: {
        authorId: row.userId,
        isPublic: deck.isPublic,
        alsoSeenBy: deck.userId,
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
        targets.flatMap((target): readonly [string, ReportedItem][] => {
          const item = itemOf(target);
          return item ? [[targetKey(target), item]] : [];
        })
      );
    },
  };
}
