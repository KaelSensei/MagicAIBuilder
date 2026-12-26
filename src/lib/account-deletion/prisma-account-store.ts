/**
 * The PostgreSQL adapter of the account store port.
 *
 * Players context, infrastructure. The schema's cascades delete what the
 * account owns. They would also delete other players' replies to its comments
 * (`DeckComment.parent` cascades), so those move first, in the same
 * transaction. Keeping the comment itself as a "deleted" placeholder (I-38
 * requirement 6.4) needs a nullable author, so a migration.
 *
 * The two updates of other players' rows are raw SQL on purpose: a Prisma
 * update sets `updatedAt`, which would mark their comments "edited" and move
 * their decks up every list sorted by date.
 *
 * Not covered: a copy whose original was deleted before the account. Nothing
 * links it to the account any more, and its author's name is no proof, since
 * two players can share one.
 *
 * @module account-deletion/prisma-account-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AccountStore, ErasedAccount } from "./account-store";

/** Long enough for a collection of 20,000 cards; Prisma's own limit is 5 seconds. */
const TRANSACTION_TIMEOUT_MS = 45_000;

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to read and write through: the app's, or a test's
 */
export function prismaAccountStore(
  client: Pick<PrismaClient, "$transaction" | "user">
): AccountStore {
  return {
    credentialsOf: async (userId) => {
      const user = await client.user.findUnique({
        where: { id: userId },
        select: { email: true, password: true },
      });
      return user && { email: user.email, passwordHash: user.password };
    },
    erase: (userId) =>
      client.$transaction((tx) => eraseWithin(tx, userId), {
        timeout: TRANSACTION_TIMEOUT_MS,
      }),
  };
}

/** The store the app deletes accounts through. */
export const accountStore = prismaAccountStore(prisma);

async function eraseWithin(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<ErasedAccount | null> {
  if (!(await lockAccount(tx, userId))) return null;

  await keepRepliesOfOthers(tx, userId);
  await forgetNameOnCopies(tx, userId);
  const links = await tx.deck.findMany({
    where: { userId, shareEnabled: true, shareToken: { not: null } },
    select: { shareToken: true },
  });
  await tx.user.delete({ where: { id: userId } });

  return { shareTokens: links.flatMap(({ shareToken }) => shareToken ?? []) };
}

/**
 * Holds the account and its comments until the transaction ends. A new row
 * that refers to one of them takes `FOR KEY SHARE` on it, which `FOR UPDATE`
 * excludes (https://www.postgresql.org/docs/16/explicit-locking.html#LOCKING-ROWS,
 * read 2026-12-26). So a reply already being written is waited for, then kept,
 * and one that comes later is refused instead of vanishing with its parent.
 *
 * @returns false when no account has that id
 */
async function lockAccount(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<boolean> {
  const locked = await tx.$executeRaw`
    SELECT 1 FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
  if (locked === 0) return false;
  await tx.$executeRaw`
    SELECT 1 FROM "DeckComment" WHERE "userId" = ${userId} FOR UPDATE`;
  return true;
}

/**
 * Moves each reply of another player from the account's comment to the nearest
 * comment above that stays, or to the top of the discussion. `climb` walks up
 * from the reply while the comment it stands on is the account's, and ends on
 * exactly one row per reply: the one whose `above` is null or someone else's.
 */
async function keepRepliesOfOthers(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<void> {
  await tx.$executeRaw`
    WITH RECURSIVE climb AS (
      SELECT reply."id" AS reply, parent."parentId" AS above
      FROM "DeckComment" reply
      JOIN "DeckComment" parent ON parent."id" = reply."parentId"
      WHERE parent."userId" = ${userId} AND reply."userId" <> ${userId}
      UNION ALL
      SELECT climb.reply, parent."parentId"
      FROM climb
      JOIN "DeckComment" parent ON parent."id" = climb.above
      WHERE parent."userId" = ${userId}
    )
    UPDATE "DeckComment" moved
    SET "parentId" = climb.above
    FROM climb
    LEFT JOIN "DeckComment" ancestor ON ancestor."id" = climb.above
    WHERE moved."id" = climb.reply
      AND (climb.above IS NULL OR ancestor."userId" <> ${userId})`;
}

/** Takes the account's name off the copies other players made of its decks. */
async function forgetNameOnCopies(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<void> {
  await tx.$executeRaw`
    UPDATE "Deck" copy
    SET "forkedFromUserName" = NULL
    FROM "Deck" original
    WHERE original."id" = copy."forkedFromDeckId"
      AND original."userId" = ${userId}
      AND copy."userId" IS DISTINCT FROM ${userId}`;
}
