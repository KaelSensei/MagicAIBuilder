// @vitest-environment node
/**
 * Runs the decision store contract against the Prisma adapter on a real
 * PostgreSQL, with what only the database does: two moderators at once, a
 * failure half-way, and the foreign keys.
 *
 * Opt-in: it runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway
 * database with every migration applied, and it never reads `DATABASE_URL`. It
 * deletes the rows it created.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DecisionDraft } from "./decision-ports";
import { prismaDecisionStore } from "./prisma-decision-store";
import {
  DECISION_STORE_CONTRACT_CASES,
  type DecisionStoreHarness,
} from "./testing/decision-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

type HidingDraft = Extract<DecisionDraft, { action: "hide" }> & {
  readonly authorId: string;
};

describe.skipIf(!databaseUrl)("Prisma decision store, contract", () => {
  const client = new PrismaClient({ datasourceUrl: databaseUrl });
  const players: string[] = [];
  const targetIds: string[] = [];
  let deckId = "";

  const harness: DecisionStoreHarness = {
    store: prismaDecisionStore(client),
    seedPlayer: async () => {
      const { id } = await client.user.create({
        data: { email: `${randomUUID()}@decision-store-contract.test` },
      });
      players.push(id);
      return id;
    },
    seedComment: async (userId) => {
      const { id } = await client.deckComment.create({
        data: { deckId, userId, body: "Buy my cards" },
      });
      targetIds.push(id);
      return { type: "comment", id };
    },
    seedReport: async (target, reporterId) => {
      const { id } = await client.report.create({
        data: {
          reporterId,
          targetType: target.type,
          targetId: target.id,
          reason: "spam",
        },
      });
      return id;
    },
    isWaiting: async (id) => {
      const report = await client.report.findUniqueOrThrow({ where: { id } });
      return report.status === "pending";
    },
  };

  beforeAll(async () => {
    const deck = await client.deck.create({
      data: { name: "Contract", userId: await harness.seedPlayer() },
    });
    deckId = deck.id;
  });
  afterAll(async () => {
    const where = { targetId: { in: targetIds } };
    await client.report.deleteMany({ where });
    await client.decision.deleteMany({ where });
    await client.user.deleteMany({ where: { id: { in: players } } });
    await client.$disconnect();
  });

  it.each([...DECISION_STORE_CONTRACT_CASES])("$name", async ({ run }) => {
    await run(harness);
  });

  async function hiding(): Promise<HidingDraft> {
    const authorId = await harness.seedPlayer();
    return {
      action: "hide",
      target: await harness.seedComment(authorId),
      authorId,
      moderatorId: await harness.seedPlayer(),
      ground: "illegal",
      facts: "Because.",
      reportIds: [],
    };
  }

  it("records one decision when two moderators hide the item at once", async () => {
    const draft = await hiding();

    const changed = await Promise.all([
      harness.store.apply(draft),
      harness.store.apply({
        ...draft,
        moderatorId: await harness.seedPlayer(),
      }),
    ]);

    expect(changed.filter(Boolean)).toHaveLength(1);
    expect(await harness.store.decisionsAbout(draft.authorId)).toHaveLength(1);
  });

  it("hides nothing when the decision cannot be recorded", async () => {
    const draft = await hiding();

    await expect(
      harness.store.apply({ ...draft, moderatorId: "no-such-account" })
    ).rejects.toThrow();

    const comment = await client.deckComment.findUniqueOrThrow({
      where: { id: draft.target.id },
    });
    expect(comment.moderationState).toBe("visible");
  });

  it("closes a report of the deck's share link when it hides the deck", async () => {
    const draft = await hiding();
    const report = await client.report.create({
      data: {
        reporterId: draft.authorId,
        targetType: "shareLink",
        targetId: deckId,
        reason: "spam",
      },
    });
    targetIds.push(deckId);

    await harness.store.apply({
      ...draft,
      target: { type: "deck", id: deckId },
      reportIds: [report.id],
    });

    expect(await harness.isWaiting(report.id)).toBe(false);
  });

  // I-38 requirement 3.5.
  it("outlives the item, its author and the moderator, without their names", async () => {
    const draft = await hiding();
    const reporterId = await harness.seedPlayer();
    const reportId = await harness.seedReport(draft.target, reporterId);
    await harness.store.apply({ ...draft, reportIds: [reportId] });

    await client.user.deleteMany({
      where: { id: { in: [draft.authorId, draft.moderatorId, reporterId] } },
    });

    const kept = await client.decision.findMany({
      where: { targetId: draft.target.id },
    });
    expect(kept).toEqual([
      expect.objectContaining({
        authorId: null,
        moderatorId: null,
        action: "hide",
        origin: "report",
        ground: "illegal",
        decidedAt: expect.any(Date),
      }),
    ]);
  });
});
