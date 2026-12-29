/**
 * The `DecisionStore` port over the `moderationState` columns and the
 * `Decision` table.
 *
 * Community context, moderation. The state is changed by one conditional
 * `UPDATE`, whose row lock makes a second moderator wait and then find nothing
 * to change, so two decisions at once never record two rows. It is written in
 * SQL because Prisma would also move `updatedAt`, and an item is not newer for
 * having been hidden and restored.
 *
 * @module community/moderation/prisma-decision-store
 */
import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import {
  isDecisionGround,
  isModeratedType,
  MODERATED_TYPES,
  type ModeratedTarget,
  type ModeratedType,
} from "./decision-contract";
import type {
  DecisionDraft,
  DecisionStore,
  HiddenTarget,
  StoredDecision,
} from "./decision-ports";
import { syncDeckSearchRows } from "@/lib/community/deck-search/prisma-public-deck-search-store";
import { targetKey } from "@/lib/community/reports/report-ports";
import { HIDDEN, VISIBLE } from "./public-content";

/** How many rows a list reads at once; the pages show the latest ones. */
const MAX_ROWS = 200;

/** Prisma's own is five seconds; a profile brings the search rows of all its public decks. */
const TRANSACTION_TIMEOUT_MS = 20_000;

/** The table of each kind; constants, so they are safe in raw SQL. */
const TABLE: Readonly<Record<ModeratedType, Prisma.Sql>> = {
  deck: Prisma.sql`"Deck"`,
  comment: Prisma.sql`"DeckComment"`,
  review: Prisma.sql`"DeckRating"`,
  profile: Prisma.sql`"User"`,
  package: Prisma.sql`"CardPackage"`,
};

const DECISION = {
  id: true,
  targetType: true,
  targetId: true,
  action: true,
  origin: true,
  ground: true,
  facts: true,
  decidedAt: true,
} as const satisfies Prisma.DecisionSelect;

type DecisionRow = Prisma.DecisionGetPayload<{ select: typeof DECISION }>;

/** The row as a decision; one of a kind this version does not know is dropped. */
function toDecisions(row: DecisionRow): readonly StoredDecision[] {
  if (!isModeratedType(row.targetType)) return [];
  return [
    {
      id: row.id,
      target: { type: row.targetType, id: row.targetId },
      action: row.action === "restore" ? "restore" : "hide",
      origin: row.origin === "report" ? "report" : "ownReview",
      ground: isDecisionGround(row.ground) ? row.ground : null,
      facts: row.facts,
      decidedAt: row.decidedAt,
    },
  ];
}

/** The waiting reports of the item among those the moderator has read. */
function readReportsOf(
  { type, id }: ModeratedTarget,
  reportIds: readonly string[]
) {
  return {
    id: { in: [...reportIds] },
    status: "pending",
    targetId: id,
    // A shared deck is reported under its own kind, with the deck's id.
    targetType: { in: type === "deck" ? ["deck", "shareLink"] : [type] },
  } satisfies Prisma.ReportWhereInput;
}

/** Moves the item to the state; false when it already was in it, or is gone. */
async function changeState(
  tx: Prisma.TransactionClient,
  { target, action }: DecisionDraft
): Promise<boolean> {
  const state = action === "hide" ? HIDDEN : VISIBLE;
  const changed = await tx.$executeRaw`
    UPDATE ${TABLE[target.type]} SET "moderationState" = ${state}
    WHERE "id" = ${target.id} AND "moderationState" <> ${state}`;
  return changed > 0;
}

/**
 * Holds the decks of a player whose profile is decided on, so that one being published or made
 * private meanwhile waits for the decision. Before the account's own row: a deck being saved holds
 * its row first and its owner's second, and the other order could block both.
 */
async function holdDecksOf(
  tx: Prisma.TransactionClient,
  { type, id }: ModeratedTarget
): Promise<void> {
  if (type !== "profile") return;
  await tx.$executeRaw`
    SELECT 1 FROM "Deck" WHERE "userId" = ${id}
    ORDER BY "id" FOR NO KEY UPDATE`;
}

/** The decks whose search row the item decides (I-75 6.1): itself, or all those of a profile. */
async function searchedDecksOf(
  tx: Prisma.TransactionClient,
  { type, id }: ModeratedTarget
): Promise<readonly string[]> {
  switch (type) {
    case "deck":
      return [id];
    case "profile": {
      const decks = await tx.deck.findMany({
        where: { userId: id },
        select: { id: true },
      });
      return decks.map((deck) => deck.id);
    }
    case "comment":
    case "review":
    case "package":
      return [];
    default: {
      const unknown: never = type;
      return unknown;
    }
  }
}

/** Closes the reports that were read, and says whether one was not the moderator's. */
async function closeReadReports(
  tx: Prisma.TransactionClient,
  draft: DecisionDraft
): Promise<boolean> {
  if (draft.action === "restore") return false;
  const { target, reportIds, moderatorId } = draft;
  const read = readReportsOf(target, reportIds);
  const fromSomeoneElse = await tx.report.findFirst({
    // `not` alone would leave out the reports whose sender's account is gone.
    where: {
      ...read,
      OR: [{ reporterId: null }, { reporterId: { not: moderatorId } }],
    },
    select: { id: true },
  });
  await tx.report.updateMany({
    where: read,
    data: {
      status: "reviewed",
      reviewedById: moderatorId,
      reviewedAt: new Date(),
    },
  });
  return fromSomeoneElse !== null;
}

/** The items hidden now, the kinds one after the other. */
async function readHidden(
  client: PrismaClient
): Promise<readonly ModeratedTarget[]> {
  const query = {
    where: { moderationState: HIDDEN },
    select: { id: true },
    take: MAX_ROWS,
  } as const;
  const reads: Readonly<
    Record<ModeratedType, () => Promise<readonly { readonly id: string }[]>>
  > = {
    deck: () => client.deck.findMany(query),
    comment: () => client.deckComment.findMany(query),
    review: () => client.deckRating.findMany(query),
    profile: () => client.user.findMany(query),
    package: () => client.cardPackage.findMany(query),
  };
  const kinds = await Promise.all(
    MODERATED_TYPES.map(async (type) =>
      (await reads[type]()).map(({ id }) => ({ type, id }))
    )
  );
  return kinds.flat();
}

/** The latest first; an item with no recorded decision comes last. */
function byLatest(a: HiddenTarget, b: HiddenTarget): number {
  return (
    (b.hiddenBy?.decidedAt.getTime() ?? 0) -
    (a.hiddenBy?.decidedAt.getTime() ?? 0)
  );
}

/**
 * The decision store over `client`.
 *
 * @param client - the Prisma client; the shared one in production
 */
export function prismaDecisionStore(client: PrismaClient): DecisionStore {
  return {
    apply: (draft) =>
      client.$transaction(
        async (tx) => {
          await holdDecksOf(tx, draft.target);
          const changed = await changeState(tx, draft);
          const followsReport = await closeReadReports(tx, draft);
          if (!changed) return false;
          await syncDeckSearchRows(tx, await searchedDecksOf(tx, draft.target));
          await tx.decision.create({
            data: {
              targetType: draft.target.type,
              targetId: draft.target.id,
              authorId: draft.authorId,
              action: draft.action,
              origin: followsReport ? "report" : "ownReview",
              ground: draft.action === "hide" ? draft.ground : null,
              facts: draft.facts,
              moderatorId: draft.moderatorId,
            },
          });
          return true;
        },
        { timeout: TRANSACTION_TIMEOUT_MS }
      ),

    async hiddenTargets() {
      const hidden = await readHidden(client);
      if (hidden.length === 0) return [];
      const rows = await client.decision.findMany({
        where: {
          action: "hide",
          OR: hidden.map(({ type, id }) => ({
            targetType: type,
            targetId: id,
          })),
        },
        orderBy: { decidedAt: "asc" },
        select: DECISION,
      });
      // In time order, so the last one of an item wins.
      const hiddenBy = new Map(
        rows
          .flatMap(toDecisions)
          .map((decision) => [targetKey(decision.target), decision])
      );
      return hidden
        .map((target) => ({
          target,
          hiddenBy: hiddenBy.get(targetKey(target)) ?? null,
        }))
        .sort(byLatest);
    },

    async decisionsAbout(authorId) {
      const rows = await client.decision.findMany({
        where: { authorId },
        orderBy: { decidedAt: "desc" },
        take: MAX_ROWS,
        select: DECISION,
      });
      return rows.flatMap(toDecisions);
    },
  };
}
