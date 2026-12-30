// @vitest-environment node
/**
 * Runs the account store contract against the Prisma adapter on a real
 * PostgreSQL, where the foreign keys cascade and the locks do their work.
 *
 * Opt-in. It runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway
 * database with every migration applied, and it never reads `DATABASE_URL`. It
 * deletes the users it created, and their rows with them.
 *
 * ```
 * CONTRACT_TEST_DATABASE_URL=postgresql://… npx vitest run src/lib/account-deletion/prisma-account-store.prisma.test.ts
 * ```
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prismaAccountStore } from "./prisma-account-store";
import {
  ACCOUNT_STORE_CONTRACT_CASES,
  type AccountStoreHarness,
} from "./testing/account-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

/** A date in the past, so that a write which sets the edit date shows. */
const WRITTEN_AT = new Date("2026-01-01T00:00:00.000Z");
const DATES = { createdAt: WRITTEN_AT, updatedAt: WRITTEN_AT };

/** Refuses to delete the users listed in `"RefusedDeletion"`, as a failing last step would. */
const REFUSAL_SETUP = [
  `CREATE TABLE IF NOT EXISTS "RefusedDeletion" ("id" TEXT PRIMARY KEY)`,
  `CREATE OR REPLACE FUNCTION refuse_deletion() RETURNS trigger AS $$
     BEGIN
       IF EXISTS (SELECT 1 FROM "RefusedDeletion" WHERE "id" = OLD."id") THEN
         RAISE EXCEPTION 'deletion refused by the test';
       END IF;
       RETURN OLD;
     END $$ LANGUAGE plpgsql`,
  `CREATE OR REPLACE TRIGGER refuse_deletion AFTER DELETE ON "User"
     FOR EACH ROW EXECUTE FUNCTION refuse_deletion()`,
];
const REFUSAL_TEARDOWN = [
  `DROP TRIGGER IF EXISTS refuse_deletion ON "User"`,
  `DROP FUNCTION IF EXISTS refuse_deletion()`,
  `DROP TABLE IF EXISTS "RefusedDeletion"`,
];

async function runStatements(
  client: PrismaClient,
  statements: readonly string[]
): Promise<void> {
  for (const statement of statements) await client.$executeRawUnsafe(statement);
}

function isEdited(updatedAt: Date): boolean {
  return updatedAt.getTime() !== WRITTEN_AT.getTime();
}

/** @returns a harness on `client` that records every user it seeds in `seededUsers` */
function prismaHarness(
  client: PrismaClient,
  seededUsers: string[]
): AccountStoreHarness {
  return {
    store: prismaAccountStore(client),
    seedAccount: async (credentials = {}) => {
      const user = await client.user.create({
        data: {
          email:
            credentials.email ?? `${randomUUID()}@account-store-contract.test`,
          password: credentials.passwordHash ?? null,
        },
      });
      seededUsers.push(user.id);
      return user.id;
    },
    seedDeck: async ({ ownerId, shareToken, copyOf }) => {
      const deck = await client.deck.create({
        data: {
          name: "Atraxa",
          userId: ownerId,
          shareToken,
          shareEnabled: shareToken !== undefined,
          forkedFromDeckId: copyOf?.deckId,
          forkedFromDeckName: copyOf && "Atraxa",
          forkedFromUserName: copyOf?.authorName,
          ...DATES,
        },
      });
      return deck.id;
    },
    seedComment: async ({ deckId, authorId, parentId }) => {
      const comment = await client.deckComment.create({
        data: { deckId, userId: authorId, parentId, body: "Hello", ...DATES },
      });
      return comment.id;
    },
    failErasing: async (userId) => {
      await client.$executeRaw`INSERT INTO "RefusedDeletion" VALUES (${userId})`;
    },
    deck: async (deckId) => {
      const row = await client.deck.findUnique({ where: { id: deckId } });
      if (!row) return null;
      return {
        copiedFromAuthor: row.forkedFromUserName,
        isMarkedEdited: isEdited(row.updatedAt),
      };
    },
    commentsOn: async (deckId) => {
      const rows = await client.deckComment.findMany({ where: { deckId } });
      return new Map(
        rows.map(({ id, parentId, updatedAt }) => [
          id,
          { id, parentId, isMarkedEdited: isEdited(updatedAt) },
        ])
      );
    },
  };
}

describe.skipIf(!databaseUrl)("Prisma account store, contract", () => {
  const client = new PrismaClient({ datasourceUrl: databaseUrl });
  const seededUsers: string[] = [];

  beforeAll(async () => {
    await client.$connect();
    await runStatements(client, REFUSAL_SETUP);
  });
  afterAll(async () => {
    await runStatements(client, REFUSAL_TEARDOWN);
    await client.user.deleteMany({ where: { id: { in: seededUsers } } });
    await client.$disconnect();
  });

  it.each(ACCOUNT_STORE_CONTRACT_CASES.map(({ name, run }) => ({ name, run })))(
    "$name",
    async ({ run }) => {
      await run(prismaHarness(client, seededUsers));
    }
  );

  it("deletes the player's printing rule with the account", async () => {
    const harness = prismaHarness(client, seededUsers);
    const userId = await harness.seedAccount();
    await client.printingPreference.create({
      data: {
        userId,
        order: "newest",
        excludeUniversesBeyond: true,
        excludeSecretLair: true,
        excludeTheList: true,
        excludePromo: true,
        ownedFirst: true,
      },
    });

    await harness.store.erase(userId);

    expect(await client.printingPreference.count({ where: { userId } })).toBe(
      0
    );
  });

  it("deletes the own printing rule of the player's decks with the account, and nobody else's", async () => {
    const harness = prismaHarness(client, seededUsers);
    const userId = await harness.seedAccount();
    const deckId = await harness.seedDeck({ ownerId: userId });
    const otherDeckId = await harness.seedDeck({
      ownerId: await harness.seedAccount(),
    });
    await client.deckPrintingRule.createMany({
      data: [deckId, otherDeckId].map((id) => ({
        deckId: id,
        order: "bling",
        excludeUniversesBeyond: false,
        excludeSecretLair: false,
        excludeTheList: false,
        excludePromo: false,
        ownedFirst: false,
      })),
    });

    await harness.store.erase(userId);

    expect(
      await client.deckPrintingRule.findMany({
        where: { deckId: { in: [deckId, otherDeckId] } },
        select: { deckId: true },
      })
    ).toEqual([{ deckId: otherDeckId }]);
  });

  it("deletes the player's pinned printings with the account, and nobody else's", async () => {
    const harness = prismaHarness(client, seededUsers);
    const userId = await harness.seedAccount();
    const other = await harness.seedAccount();
    await client.printingPin.createMany({
      data: [userId, other].map((owner) => ({
        userId: owner,
        oracleId: "oracle-sol-ring",
        cardName: "Sol Ring",
        scryfallId: "sol-ring-lea",
        setCode: "lea",
        collectorNumber: "270",
      })),
    });

    await harness.store.erase(userId);

    expect(
      await client.printingPin.findMany({
        where: { userId: { in: [userId, other] } },
        select: { userId: true },
      })
    ).toEqual([{ userId: other }]);
  });

  it("deletes the player's deck projects with the account, and nobody else's", async () => {
    const harness = prismaHarness(client, seededUsers);
    const userId = await harness.seedAccount();
    const other = await harness.seedAccount();
    for (const owner of [userId, other]) {
      await client.deckProject.create({
        data: {
          userId: owner,
          name: "One of each",
          template: "identities32",
          slots: { create: { key: "WU", skipped: true } },
        },
      });
    }

    await harness.store.erase(userId);

    expect(
      await client.projectSlot.findMany({
        where: { project: { userId: { in: [userId, other] } } },
        select: { project: { select: { userId: true } } },
      })
    ).toEqual([{ project: { userId: other } }]);
  });

  it("deletes the player's wanted cards with the account, and nobody else's", async () => {
    const harness = prismaHarness(client, seededUsers);
    const userId = await harness.seedAccount();
    const other = await harness.seedAccount();
    await client.wantedItem.createMany({
      data: [userId, other].map((owner) => ({
        userId: owner,
        wishKey: "oracle-sol-ring|any|any|any|any",
        oracleId: "oracle-sol-ring",
        cardName: "Sol Ring",
        scryfallId: "sol-ring-lea",
        setCode: "lea",
        collectorNumber: "270",
        quantity: 1,
        strictness: "anyPrinting",
        finish: "any",
        language: "any",
        minCondition: "any",
        priority: "normal",
        position: -1,
      })),
    });

    await harness.store.erase(userId);

    expect(
      await client.wantedItem.findMany({
        where: { userId: { in: [userId, other] } },
        select: { userId: true },
      })
    ).toEqual([{ userId: other }]);
  });

  it("deletes the player's gift settings with the account, and nobody else's", async () => {
    const harness = prismaHarness(client, seededUsers);
    const userId = await harness.seedAccount();
    const other = await harness.seedAccount();
    await client.wishlistSettings.createMany({
      data: [userId, other].map((owner) => ({
        userId: owner,
        giftAudience: "link",
        shareToken: `gift-${owner}`,
      })),
    });

    await harness.store.erase(userId);

    expect(
      await client.wishlistSettings.findMany({
        where: { userId: { in: [userId, other] } },
        select: { userId: true },
      })
    ).toEqual([{ userId: other }]);
  });

  // I-56 slice 4.
  it("deletes what was reserved on the player's own list, and leaves what they reserved for others to nobody", async () => {
    const harness = prismaHarness(client, seededUsers);
    const userId = await harness.seedAccount();
    const other = await harness.seedAccount();
    const reserve = async (owner: string, reserver: string) => {
      const list = await client.wishlistSettings.create({
        data: { userId: owner, giftAudience: "link", shareToken: `g-${owner}` },
      });
      await client.giftReservation.create({
        data: {
          listId: list.id,
          cardName: "Sol Ring",
          copies: 1,
          reserverUserId: reserver,
          linkHash: "hash",
          round: 0,
        },
      });
      return list.id;
    };
    const lists = [await reserve(userId, other), await reserve(other, userId)];

    await harness.store.erase(userId);

    expect(
      await client.giftReservation.findMany({
        where: { listId: { in: lists } },
        select: { listId: true, reserverUserId: true, state: true },
      })
    ).toEqual([{ listId: lists[1], reserverUserId: null, state: "active" }]);
  });

  it("keeps a reply that was being written when the deletion began", async () => {
    const harness = prismaHarness(client, seededUsers);
    const leaver = await harness.seedAccount();
    const other = await harness.seedAccount();
    const deckId = await harness.seedDeck({ ownerId: other });
    const opening = await harness.seedComment({ deckId, authorId: leaver });

    let erasing: Promise<unknown> = Promise.resolve();
    const reply = await client.$transaction(async (tx) => {
      const row = await tx.deckComment.create({
        data: {
          deckId,
          userId: other,
          parentId: opening,
          body: "Wait",
          ...DATES,
        },
      });
      erasing = harness.store.erase(leaver);
      // Long enough for the deletion to reach the comment this reply holds.
      await new Promise((resolve) => setTimeout(resolve, 500));
      return row.id;
    });
    await erasing;

    expect([...(await harness.commentsOn(deckId)).keys()]).toEqual([reply]);
  });

  it("ends every session, passkey, challenge and second step with the account, and none when the deletion fails", async () => {
    const harness = prismaHarness(client, seededUsers);
    const leaver = await harness.seedAccount();
    const other = await harness.seedAccount();
    await client.userSession.createMany({
      data: [leaver, leaver, other].map((userId) => ({
        userId,
        sid: randomUUID(),
        absoluteExpiresAt: new Date("2099-01-01T00:00:00.000Z"),
      })),
    });
    // One app an account; the rest twice for the one who leaves.
    for (const userId of [leaver, other]) {
      await client.totpFactor.create({
        data: { userId, secretCiphertext: "sealed", keyId: "any" },
      });
    }
    for (const userId of [leaver, leaver, other]) {
      await client.recoveryCode.create({
        data: { userId, codeHash: randomUUID() },
      });
      await client.pendingSignIn.create({
        data: {
          userId,
          tokenHash: randomUUID(),
          method: "password",
          expiresAt: new Date("2099-01-01T00:00:00.000Z"),
        },
      });
      const credential = randomUUID();
      await client.passkey.create({
        data: {
          userId,
          credentialId: credential,
          publicKey: new Uint8Array([1]),
          counter: 0,
          backedUp: false,
          name: "Laptop",
        },
      });
      await client.authChallenge.create({
        data: {
          challenge: credential,
          kind: "passkey-register",
          userId,
          sid: "any",
          expiresAt: new Date("2099-01-01T00:00:00.000Z"),
        },
      });
    }
    const leftOf = async (userId: string) => {
      const where = { userId };
      return Promise.all([
        client.userSession.count({ where }),
        client.passkey.count({ where }),
        client.authChallenge.count({ where }),
        client.recoveryCode.count({ where }),
        client.pendingSignIn.count({ where }),
        client.totpFactor.count({ where }),
      ]);
    };

    await harness.failErasing(leaver);
    await expect(harness.store.erase(leaver)).rejects.toThrow();
    expect(await leftOf(leaver)).toEqual([2, 2, 2, 2, 2, 1]);

    await client.$executeRaw`DELETE FROM "RefusedDeletion" WHERE "id" = ${leaver}`;
    await harness.store.erase(leaver);
    expect(await leftOf(leaver)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(await leftOf(other)).toEqual([1, 1, 1, 1, 1, 1]);
  });
});
