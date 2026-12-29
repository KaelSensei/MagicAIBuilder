// @vitest-environment node
/**
 * Runs the commitment row contract against the Prisma adapter on a real
 * PostgreSQL, so the owner filters are proven where they run: in the
 * database.
 *
 * Opt-in. It runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway
 * database with every migration applied; otherwise it is skipped, as in the
 * default `pnpm test`; `lighthouse.yml` runs it. It never reads `DATABASE_URL`, which
 * may point at a shared or production database. It deletes exactly the users
 * it created; their decks, deck rows and collection rows go with them
 * (`onDelete: Cascade`).
 *
 * ```sh
 * CONTRACT_TEST_DATABASE_URL=postgresql://… npx vitest run src/lib/collection/prisma-commitment-rows.prisma.test.ts
 * ```
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import { prismaDeckBuildStore } from "@/lib/deck/builds/prisma-deck-build-store";
import { prismaCommitmentRows } from "./prisma-commitment-rows";
import {
  COMMITMENT_ROWS_CONTRACT_CASES,
  type CommitmentRowsHarness,
} from "./testing/commitment-rows-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

/** @returns a harness on `client` that records every user it seeds in `seededUsers` */
function prismaHarness(
  client: PrismaClient,
  seededUsers: string[]
): CommitmentRowsHarness {
  return {
    rows: prismaCommitmentRows(client),
    seedPlayer: async () => {
      const user = await client.user.create({
        data: { email: `${randomUUID()}@commitment-rows-contract.test` },
      });
      seededUsers.push(user.id);
      return user.id;
    },
    seedDeck: async ({ ownerId, name, cards }) => {
      const deck = await client.deck.create({
        data: {
          name,
          userId: ownerId,
          cards: {
            create: cards.map((card) => ({
              ...card,
              name: card.scryfallId,
              colorIdentity: [],
            })),
          },
        },
      });
      return deck.id;
    },
    seedBuild: async ({ deckId, name, assembledSeparately, changes }) => {
      const { userId } = await client.deck.findUniqueOrThrow({
        where: { id: deckId },
        select: { userId: true },
      });
      const store = prismaDeckBuildStore(client);
      const deck = { userId: userId ?? "", deckId };
      const main = await store.readMain(deck);
      const created = await store.create(deck, {
        details: {
          name,
          description: null,
          targetBracket: null,
          manualBracket: null,
        },
        changes,
        mainFingerprint: mainFingerprint(main?.cards ?? []),
      });
      if (created.kind !== "created") throw new Error(created.kind);
      const { id: buildId } = created.summary;
      await store.edit({ ...deck, buildId }, { assembledSeparately });
      return buildId;
    },
    seedOwned: async ({ ownerId, scryfallId, quantity, foil }) => {
      await client.collectionCard.create({
        data: { userId: ownerId, scryfallId, quantity, foil, name: scryfallId },
      });
    },
  };
}

describe.skipIf(databaseUrl === undefined)(
  "Prisma commitment rows on PostgreSQL",
  () => {
    // Built in `beforeAll`: a skipped suite still runs this body to list its
    // cases, and must not build a client.
    let client: PrismaClient;
    const seededUsers: string[] = [];

    beforeAll(async () => {
      client = new PrismaClient({ datasourceUrl: databaseUrl });
      await client.$connect();
    });

    afterAll(async () => {
      await client.user.deleteMany({ where: { id: { in: seededUsers } } });
      await client.$disconnect();
    });

    describe("CommitmentRowRepository contract", () => {
      for (const contractCase of COMMITMENT_ROWS_CONTRACT_CASES) {
        it(contractCase.name, async () => {
          await expect(
            contractCase.run(prismaHarness(client, seededUsers))
          ).resolves.toBeUndefined();
        });
      }
    });
  }
);
