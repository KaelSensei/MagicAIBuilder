// @vitest-environment node
/**
 * Runs the contract of the Google link store against the Prisma adapter on a
 * real PostgreSQL, and pins what only a database can show: a write that fails
 * takes the others back, and the migration that clears the tokens clears them
 * and nothing else, however often it runs.
 *
 * Opt-in, as `prisma-session-store.prisma.test.ts` is: it runs only when
 * `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every migration
 * applied, and never reads `DATABASE_URL`. It deletes the accounts it created.
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prismaSecurityLog } from "@/lib/auth/security-log/prisma-security-log";
import { prismaGoogleLinkStore } from "./prisma-google-link-store";
import {
  aLink,
  GOOGLE_LINK_STORE_CONTRACT_CASES,
  loggedTypes,
  type GoogleLinkStoreHarness,
} from "./testing/google-link-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;
const CLEAR_TOKENS = readFileSync(
  "prisma/migrations/20261228030000_clear_google_tokens/migration.sql",
  "utf8"
);

describe.skipIf(!databaseUrl)("Prisma Google link store, contract", () => {
  let client: PrismaClient;
  let harness: GoogleLinkStoreHarness;
  const seeded: string[] = [];

  // A skipped suite still runs this body to list its cases, and must not build a client.
  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl, log: [] });
    harness = {
      links: prismaGoogleLinkStore(client),
      log: prismaSecurityLog(client),
      seedAccount: async (googleId) => {
        const address = `${randomUUID()}@google-contract.test`;
        const google = googleId && {
          type: "oidc",
          provider: "google",
          providerAccountId: googleId,
        };
        const { id } = await client.user.create({
          data: {
            email: address,
            accounts: google ? { create: google } : undefined,
          },
        });
        seeded.push(id);
        return { userId: id, address };
      },
      ownerOf: async (googleId) => {
        const found = await client.account.findFirst({
          where: { provider: "google", providerAccountId: googleId },
        });
        return found?.userId ?? null;
      },
      verifiedAt: async (userId) => {
        const user = await client.user.findUnique({ where: { id: userId } });
        return user?.emailVerified ?? null;
      },
    };
  });
  afterAll(async () => {
    await client.user.deleteMany({ where: { id: { in: seeded } } });
    await client.$disconnect();
  });

  it.each(GOOGLE_LINK_STORE_CONTRACT_CASES)("$name", ({ run }) => run(harness));

  it("links nothing when the last write fails", async () => {
    const { userId, address } = await harness.seedAccount();
    // PostgreSQL holds no NUL byte in a text: the line of the log is refused.
    const place = { browser: "\u0000", os: null, country: null };
    const link = aLink(userId, { verifiedAddress: address, place });

    await expect(harness.links.link(link)).rejects.toThrow();

    expect(await harness.ownerOf(link.googleId)).toBeNull();
    expect(await harness.verifiedAt(userId)).toBeNull();
    expect(await loggedTypes(harness, userId)).toEqual([]);
  });

  it("clears the tokens of Google's rows, twice as well as once, and nothing else", async () => {
    const { userId } = await harness.seedAccount();
    const tokens = {
      access_token: "an access token",
      refresh_token: "a refresh token",
      id_token: "an ID token",
    };
    const others = {
      userId,
      type: "oidc",
      expires_at: 1_798_000_000,
      token_type: "bearer",
      scope: "openid email",
      session_state: "a state",
    };
    const google = { provider: "google", providerAccountId: randomUUID() };
    const elsewhere = { provider: "other", providerAccountId: randomUUID() };
    await client.account.createMany({
      data: [
        { ...tokens, ...others, ...google },
        // One token is enough for a row to be cleared.
        {
          ...others,
          provider: "google",
          providerAccountId: randomUUID(),
          id_token: "alone",
        },
        { ...tokens, ...others, ...elsewhere },
      ],
    });

    for (const run of [1, 2]) {
      const cleared = await client.$executeRawUnsafe(CLEAR_TOKENS);
      if (run === 2) expect(cleared).toBe(0);
    }

    const rows = await client.account.findMany({ where: { userId } });
    const none = { access_token: null, refresh_token: null, id_token: null };
    const googles = rows.filter(({ provider }) => provider === "google");
    expect(googles).toHaveLength(2);
    for (const row of googles)
      expect(row).toMatchObject({ ...others, ...none });
    expect(googles.map((row) => row.providerAccountId)).toContain(
      google.providerAccountId
    );
    expect(rows.find(({ provider }) => provider === "other")).toMatchObject({
      ...tokens,
      ...others,
    });
  });
});
