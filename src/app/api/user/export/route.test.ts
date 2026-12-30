// @vitest-environment node
/**
 * `GET /api/user/export`, sociable: the real route, guard, rate limit, reader
 * and archive builder, over an in-memory database that holds the caller's
 * rows and other players' (I-38 requirement 7, slice 4).
 *
 * Two boundaries are faked: the Auth.js session (`auth()`) and the database
 * behind `@/lib/db/prisma` (`src/test/in-memory-prisma-tables.ts`, which
 * honours `where` and `select`, so a leak through either would show here).
 * The 401 without a session is pinned by `src/app/api/route-policy.test.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { accountArchiveSchema } from "@/lib/account-export/archive-schema";
import {
  FAN_EMAIL,
  PLAYER,
  RIVAL,
  SECRETS,
  seedAccounts,
} from "@/test/account-export-seed";

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  tables: new Map<string, readonly Readonly<Record<string, unknown>>[]>(),
}));

vi.mock(import("@/lib/auth/config"), () => ({
  auth: fake.auth,
  handlers: {
    GET: async () => new Response(null, { status: 200 }),
    POST: async () => new Response(null, { status: 200 }),
  },
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { inMemoryPrisma } = await import("@/test/in-memory-prisma-tables");
  return inMemoryPrisma(await importOriginal(), fake.tables);
});

import { GET } from "./route";

const HOUR_MS = 60 * 60 * 1000;

/** Key names a credential travels under. */
const CREDENTIAL_KEY = /password|hash|token|secret/i;

/** Signs the caller in as `userId`, as the session cookie would. */
function signInAs(userId: string): void {
  fake.auth.mockResolvedValue({ user: { id: userId } });
}

/** @returns every key of every object in `value`, at any depth */
function keysDeep(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysDeep);
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => [
    key,
    ...keysDeep(child),
  ]);
}

/** Moves the clock past the export budget's window, so each test starts fresh. */
let clock = Date.parse("2026-11-19T10:00:00.000Z");

beforeEach(() => {
  clock += 2 * HOUR_MS;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(clock);
  vi.stubEnv("PLAYWRIGHT_TEST", "0");
  fake.auth.mockReset();
  seedAccounts(fake.tables);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("GET /api/user/export", () => {
  it("returns the caller's decks and collection and no other player's rows", async () => {
    signInAs(PLAYER);

    const response = await GET();

    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).toContain("Atraxa superfriends");
    expect(text).toContain("Sol Ring");
    expect(text).toContain("Arcane Signet");
    expect(text).not.toContain("Rival's secret deck");
    expect(text).not.toContain("Mana Crypt");
    expect(text).not.toContain("Rival's added card");
    expect(text).not.toContain("Rival's build");
    expect(text).not.toContain("Jeweled Lotus");
    expect(text).not.toContain("Rival review");
    expect(text).not.toContain("Rival comment on your deck");
    expect(text).not.toContain("Rival package");
    expect(text).not.toContain("Rival problem report");
    expect(text).not.toContain("Anonymous problem report");
    expect(text).not.toContain("Rival report about you");
    expect(text).not.toContain("Rival decision facts");
    expect(text).not.toContain(RIVAL);
  });

  it("carries the printing rule of a deck that has its own (I-57 slice 10)", async () => {
    signInAs(PLAYER);

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    expect(archive.decks.map(({ printingRule }) => printingRule)).toEqual([
      {
        order: "bling",
        frame: null,
        exclusions: ["secretLair"],
        ownedFirst: false,
        updatedAt: "2026-10-01T09:00:00.000Z",
      },
    ]);
  });

  it("is whole while the table of the decks' rules does not exist", async () => {
    signInAs(PLAYER);
    const missing = () => {
      throw Object.assign(new Error("no table"), { code: "P2021" });
    };
    fake.tables.set("deckPrintingRule", Object.assign([], { filter: missing }));

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    expect(archive.decks.map(({ printingRule }) => printingRule)).toEqual([
      null,
    ]);
    expect(archive.printingPreference).not.toBeNull();
  });

  it("carries each deck's theme as it is stored", async () => {
    signInAs(PLAYER);

    const { decks } = await (await GET()).json();

    expect(decks[0]).toMatchObject({
      name: "Atraxa superfriends",
      theme: {
        handles: [{ kind: "cardType", value: "Planeswalker" }],
        match: "any",
        countBasics: false,
      },
    });
  });

  it("carries each deck's builds with their changes as stored", async () => {
    signInAs(PLAYER);

    const { decks } = await (await GET()).json();

    expect(decks[0].builds).toEqual([
      {
        id: "build-mine",
        slug: "table-b2",
        name: "Table B2",
        description: "For the shop",
        position: 0,
        targetBracket: 2,
        manualBracket: null,
        assembledSeparately: true,
        visibility: "withDeck",
        createdAt: "2026-10-01T09:00:00.000Z",
        updatedAt: "2026-10-01T09:00:00.000Z",
        changes: [
          {
            position: 0,
            zone: "main",
            slot: null,
            cardName: "Mystic Remora",
            expected: null,
            value: { quantity: 1, printing: "a-printing" },
          },
        ],
      },
    ]);
  });

  it("validates against the published schema, with a row in every section the caller has", async () => {
    signInAs(PLAYER);

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    expect(archive.schemaVersion).toBe(2);
    expect(archive.generatedAt).toBe(new Date(clock).toISOString());
    expect(archive.profile).toMatchObject({ id: PLAYER, username: "kael" });
    expect(archive.decks.map((deck) => deck.cards.length)).toEqual([2]);
    expect(archive.decks[0]?.snapshots.map((shot) => shot.name)).toEqual([
      "Before the cut",
    ]);
    expect(archive.decks[0]?.changeSets).toEqual([
      {
        id: "change-set-mine",
        kind: "completion",
        appliedAt: expect.any(String),
        revertedAt: null,
        beforeSnapshotId: null,
        changeSet: {
          ruleVersion: 5,
          lines: [{ action: "add", name: "Arcane Signet" }],
        },
      },
    ]);
    expect(archive.cardPackages[0]?.cards.map((card) => card.name)).toEqual([
      "Command Tower",
    ]);
    expect(archive.aiUsage.monthlyCounts).toEqual([
      { key: "ai.build", periodStart: "2026-10-01T09:00:00.000Z", used: 3 },
    ]);
    const counts = {
      deckFolders: archive.deckFolders.length,
      collection: archive.collection.length,
      acquisitionIntents: archive.acquisitionIntents.length,
      ratings: archive.ratings.length,
      votes: archive.votes.length,
      comments: archive.comments.length,
      playtests: archive.playtests.length,
      following: archive.following.length,
      followers: archive.followers.length,
      savedDecks: archive.savedDecks.length,
      publicDeckFolders: archive.publicDeckFolders.length,
      apiKeys: archive.apiKeys.length,
      reportsFiled: archive.reportsFiled.length,
      moderationDecisions: archive.moderationDecisions.length,
      problemReports: archive.problemReports.length,
      sessions: archive.sessions.length,
      securityEvents: archive.securityEvents.length,
      passkeys: archive.passkeys.length,
      linkedAccounts: archive.linkedAccounts.length,
      aiCalls: archive.aiUsage.calls.length,
    };
    expect(Object.values(counts).every((count) => count === 1)).toBe(true);
    expect(archive.notificationPreferences?.mentions).toBe(false);
    expect(archive.printingPreference).toMatchObject({
      order: "frame",
      frame: "classic",
      exclusions: ["universesBeyond", "promo"],
      ownedFirst: true,
    });
    expect(archive.releaseNotesSeen).toEqual({ version: "0.2.0" });
    // I-61 slice 10: who the player is at Google, and no token.
    expect(archive.linkedAccounts).toEqual([
      { provider: "google", providerAccountId: "google-1" },
    ]);
    expect(archive.helpPanelsDismissed).toEqual(["collection"]);
    // I-61 slice 8: neither the credential nor its key.
    expect(archive.passkeys).toEqual([
      {
        name: "Laptop",
        backedUp: true,
        createdAt: "2026-10-01T09:00:00.000Z",
        lastUsedAt: null,
      },
    ]);
    // I-61 slice 9: neither the app's secret nor a code's digest.
    expect(archive.twoStep).toEqual({
      onSince: "2026-10-01T09:00:00.000Z",
      recoveryCodesLeft: 1,
    });
    expect(archive.printingPins).toEqual([
      {
        cardName: "Sol Ring",
        oracleId: "oracle-sol-ring",
        scryfallId: `sol-ring-of-${PLAYER}`,
        setCode: "lea",
        collectorNumber: "270",
        pinnedAt: "2026-10-01T09:00:00.000Z",
      },
    ]);
  });

  // I-52 slice 7, I-64 slice 8: the code reaches production before the migration.
  it("is whole while the tables of the release notes seen and of the help panels do not exist", async () => {
    signInAs(PLAYER);
    const missing: Readonly<Record<string, unknown>>[] = [];
    missing.filter = () => {
      throw Object.assign(new Error("no such table"), { code: "P2021" });
    };
    fake.tables.set("releaseNotesSeen", missing);
    fake.tables.set("helpPanelDismissal", missing);

    const response = await GET();

    expect(response.status).toBe(200);
    const archive = accountArchiveSchema.parse(await response.json());
    expect(archive.releaseNotesSeen).toBeNull();
    expect(archive.helpPanelsDismissed).toEqual([]);
    expect(archive.decks).toHaveLength(1);
  });

  // I-57 slice 11: the site may run before the migration that creates the table.
  it("holds no pinned printing and no passkey, and everything else, before their table exists", async () => {
    signInAs(PLAYER);
    const missing = () => {
      throw Object.assign(new Error("no table"), { code: "P2021" });
    };
    fake.tables.set("printingPin", Object.assign([], { filter: missing }));
    // I-56 slice 1.
    fake.tables.set("wantedItem", Object.assign([], { filter: missing }));
    // I-113 slice 2.
    fake.tables.set("deckProject", Object.assign([], { filter: missing }));
    // I-56 slice 3.
    fake.tables.set("wishlistSettings", Object.assign([], { filter: missing }));
    // I-56 slice 4.
    fake.tables.set("giftReservation", Object.assign([], { filter: missing }));
    // I-61 slices 8 and 9, for the same reason.
    for (const table of ["passkey", "totpFactor", "recoveryCode"]) {
      fake.tables.set(table, Object.assign([], { filter: missing }));
    }

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    expect(archive.printingPins).toEqual([]);
    expect(archive.wantedItems).toEqual([]);
    expect(archive.deckProjects).toEqual([]);
    expect(archive.wishlistSettings).toBeNull();
    expect(archive.giftReservations).toEqual([]);
    expect(archive.twoStep).toBeNull();
    expect(archive.printingPreference).not.toBeNull();
  });

  // I-56 slice 1.
  it("carries the caller's own wanted cards, as they were asked for", async () => {
    signInAs(PLAYER);

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    expect(archive.wantedItems).toEqual([
      {
        cardName: "Sol Ring",
        oracleId: "oracle-sol-ring",
        scryfallId: `sol-ring-of-${PLAYER}`,
        setCode: "lea",
        collectorNumber: "270",
        quantity: 2,
        strictness: "anyPrinting",
        finish: "foil",
        language: "any",
        minCondition: "NM",
        priority: "high",
        forGifts: true,
        forTrade: false,
        source: "plan",
        createdAt: "2026-10-01T09:00:00.000Z",
      },
    ]);
  });

  // I-56 slice 3: whoever reads the archive must not be able to open the page.
  it("carries the caller's gift settings, without the link's token", async () => {
    signInAs(PLAYER);

    const text = await (await GET()).text();

    const archive = accountArchiveSchema.parse(JSON.parse(text));
    expect(archive.wishlistSettings).toEqual({
      giftAudience: "link",
      showPrices: false,
      createdAt: "2026-10-01T09:00:00.000Z",
      updatedAt: expect.stringMatching(/^2026-/),
    });
    expect(text).not.toContain("gift-token");
  });

  // I-56 slice 4.
  it("carries what the caller reserved for others, without saying for whom", async () => {
    signInAs(PLAYER);

    const text = await (await GET()).text();

    const archive = accountArchiveSchema.parse(JSON.parse(text));
    expect(archive.giftReservations).toEqual([
      {
        cardName: "Mox Opal",
        copies: 1,
        state: "active",
        createdAt: "2026-10-01T09:00:00.000Z",
        renewedAt: null,
      },
    ]);
    expect(text).not.toContain(`gift-settings-${RIVAL}`);
    expect(text).not.toContain("wanted-by-another");
  });

  it("is the same for the owner of a list whether a card of it is reserved or not", async () => {
    signInAs(PLAYER);
    const read = async () => {
      vi.setSystemTime((clock += 2 * HOUR_MS));
      const { generatedAt: _generatedAt, ...archive } =
        accountArchiveSchema.parse(await (await GET()).json());
      return archive;
    };
    const reserved = await read();

    fake.tables.set(
      "giftReservation",
      (fake.tables.get("giftReservation") ?? []).filter(
        ({ reserverUserId }) => reserverUserId === PLAYER
      )
    );

    expect(await read()).toEqual(reserved);
  });

  // I-56 slice 2: the site may run before the migration that adds the column.
  it("still carries the wanted cards while nothing says where they came from", async () => {
    signInAs(PLAYER);
    const rows = fake.tables.get("wantedItem") ?? [];
    let reads = 0;
    const filter = (...args: Parameters<typeof rows.filter>) => {
      reads += 1;
      if (reads > 1) return rows.filter(...args);
      throw Object.assign(new Error("no column"), { code: "P2022" });
    };
    fake.tables.set(
      "wantedItem",
      Object.assign(
        rows.map(({ source: _source, ...row }) => row),
        { filter }
      )
    );

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    expect(archive.wantedItems).toMatchObject([
      { cardName: "Sol Ring", source: "manual" },
    ]);
  });

  // I-113 slice 2.
  it("carries the caller's own deck projects, with what was decided for each slot", async () => {
    signInAs(PLAYER);

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    const undecided = {
      deckId: null,
      plannedCommander: null,
      note: null,
      skipped: false,
    };
    expect(archive.deckProjects).toEqual([
      {
        name: "One of each",
        template: "identities32",
        createdAt: "2026-10-01T09:00:00.000Z",
        slots: [
          { ...undecided, slot: "WU", deckId: "deck-mine" },
          {
            ...undecided,
            slot: "U",
            plannedCommander: {
              name: "Talrand, Sky Summoner",
              oracleId: "oracle-talrand",
            },
            note: "counterspells",
          },
        ],
      },
    ]);
  });

  // I-52 slice 5: what the team made of a report is data about it.
  it("carries the state and the answer of a problem report, and the public issue's address", async () => {
    signInAs(PLAYER);

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    expect(archive.problemReports).toMatchObject([
      {
        reference: "K7QF2-9XMPT",
        status: "fixed",
        answer: "It is done.",
        issue: "https://github.com/KaelSensei/MagicAIBuilder/issues/42",
        triagedAt: "2026-10-01T09:00:00.000Z",
        closedAt: "2026-10-01T09:00:00.000Z",
      },
    ]);
  });

  // I-38 slice 9: the author's copy of each statement of reasons, without its moderator.
  it("carries the decisions about the caller's own content, with their reasons", async () => {
    signInAs(PLAYER);

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    expect(archive.moderationDecisions).toEqual([
      {
        targetType: "comment",
        targetId: "comment-1",
        action: "hide",
        origin: "report",
        ground: "rules",
        facts: "It is an advert.",
        decidedAt: expect.any(String),
      },
    ]);
  });

  // I-38 slice 8: a report names any public item, with the reference its reporter was given.
  it("carries the report the caller filed, with what it says and its reference", async () => {
    signInAs(PLAYER);

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    expect(archive.reportsFiled).toEqual([
      expect.objectContaining({
        reference: "R-0PLAYER1",
        targetType: "comment",
        targetId: "comment-theirs",
        reason: "harassment",
        explanation: "It insults another player.",
        goodFaith: true,
        status: "pending",
      }),
    ]);
  });

  it("holds no key named like a password, hash, token or secret, and no credential value", async () => {
    signInAs(PLAYER);

    const text = await (await GET()).text();

    expect(
      keysDeep(JSON.parse(text)).filter((key) => CREDENTIAL_KEY.test(key))
    ).toEqual([]);
    expect(
      Object.values(SECRETS).filter((secret) => text.includes(secret))
    ).toEqual([]);
  });

  it("names the other player of each follow by public handle and date only", async () => {
    signInAs(PLAYER);

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    expect(archive.following).toEqual([
      { username: "rival", since: "2026-10-01T09:00:00.000Z" },
    ]);
    expect(archive.followers).toEqual([
      { username: "fan", since: "2026-10-01T09:00:00.000Z" },
    ]);
    expect(JSON.stringify(archive)).not.toContain(FAN_EMAIL);
  });

  it("carries each deck as the builder's plain-text list", async () => {
    signInAs(PLAYER);

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    expect(archive.decks[0]?.plainText).toBe(
      [
        "Commander",
        "1 Atraxa, Praetors' Voice",
        "",
        "Deck",
        "1 Sol Ring",
        "// Note: Turn one, always",
      ].join("\n")
    );
  });

  it("counts each snapshot's card copies as the deck list does, and keeps the stored number of a list it cannot read", async () => {
    const storedRow = (name: string, overrides: Record<string, unknown>) => ({
      scryfallId: `printing-${name}`,
      name,
      quantity: 1,
      zone: "main",
      category: "other",
      isCommander: false,
      isPartner: false,
      ...overrides,
    });
    fake.tables.set("deckSnapshot", [
      {
        id: "snapshot-rows",
        deckId: "deck-mine",
        name: "Saved when rows were counted",
        cardList: [
          storedRow("Atraxa, Praetors' Voice", { isCommander: true }),
          storedRow("Forest", { quantity: 30 }),
          storedRow("Sol Ring", {}),
          storedRow("Swords to Plowshares", { zone: "sideboard" }),
        ],
        commander: "Atraxa, Praetors' Voice",
        cardCount: 4,
        createdAt: new Date("2026-10-01T09:00:00.000Z"),
      },
      {
        id: "snapshot-unreadable",
        deckId: "deck-mine",
        name: "Unreadable",
        cardList: [{ name: "Sol Ring" }],
        commander: null,
        cardCount: 2,
        createdAt: new Date("2026-10-01T09:00:00.000Z"),
      },
    ]);
    signInAs(PLAYER);

    const archive = accountArchiveSchema.parse(await (await GET()).json());

    const counts = Object.fromEntries(
      (archive.decks[0]?.snapshots ?? []).map((shot) => [
        shot.name,
        shot.cardCount,
      ])
    );
    expect(counts).toEqual({
      "Saved when rows were counted": 32,
      Unreadable: 2,
    });
  });

  it("answers a JSON attachment with a dated file name, never cached", async () => {
    signInAs(PLAYER);

    const response = await GET();

    expect(response.headers.get("content-type")).toBe(
      "application/json; charset=utf-8"
    );
    expect(response.headers.get("content-disposition")).toBe(
      `attachment; filename="magicaibuilder-account-${new Date(clock).toISOString().slice(0, 10)}.json"`
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("refuses a second export within the hour with 429 and Retry-After, and still serves another player", async () => {
    signInAs(PLAYER);
    expect((await GET()).status).toBe(200);
    vi.setSystemTime(clock + HOUR_MS / 2);

    const refused = await GET();
    signInAs(RIVAL);
    const otherPlayer = await GET();

    expect(refused.status).toBe(429);
    expect(refused.headers.get("retry-after")).toBe(String(30 * 60));
    expect(await refused.json()).toEqual({ error: expect.any(String) });
    expect(otherPlayer.status).toBe(200);
  });

  it("serves the caller again once the hour has passed", async () => {
    signInAs(PLAYER);
    expect((await GET()).status).toBe(200);
    vi.setSystemTime(clock + HOUR_MS);

    const again = await GET();

    expect(again.status).toBe(200);
  });
});
