// @vitest-environment node
/**
 * The printings of cards copied from another player, through the fork and card package routes (I-57
 * slice 8, requirement 3.3): a fork keeps its source's by default, a package follows the player's
 * saved rule by default, and each takes the other on request.
 *
 * Sociable from the routes to the network: MSW stands in for Scryfall, with the fake search over
 * recorded printings behind it. The tables are in memory, and the session is faked.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { preferenceOf } from "@/lib/printing/printing-preference";
import { DEFAULT_PRINTING_RULE } from "@/lib/printing/printing-rule";
import { fakeScryfallSearch } from "@/lib/printing/testing/fake-scryfall-search";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { answerPastTheLimit } from "@/test/route-budget";

const Row = z.object({
  name: z.string(),
  scryfallId: z.string(),
  printingSource: z.string(),
  price: z.number().nullable(),
  quantity: z.number(),
  zone: z.string(),
  category: z.string(),
});
const Fork = z.object({
  commanderId: z.string().nullable(),
  forkedFromDeckId: z.string(),
  forkedFromUserName: z.string().nullable(),
  isPublic: z.boolean(),
  cards: z.object({ create: z.array(Row) }),
});

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  cache: new Map<string, { readonly data: unknown; readonly cachedAt: Date }>(),
  rules: new Map<string, unknown>(),
  deckRules: new Map<string, unknown>(),
  deckRulesRead: new Array<string>(),
  pins: new Array<{ readonly cardName: string; readonly scryfallId: string }>(),
  source: { current: null as unknown },
  held: new Array<unknown>(),
  forks: new Array<unknown>(),
  added: new Array<unknown>(),
  versionSteps: { count: 0 },
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { privateDeckTransaction } = await import("@/test/no-search-row");
  return stubPrisma(await importOriginal(), {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => where,
    },
    printingPreference: {
      findUnique: async ({ where }: { where: { userId: string } }) =>
        fake.rules.get(where.userId) ?? null,
    },
    deckPrintingRule: {
      findFirst: async ({ where }: { where: { deckId: string } }) => {
        fake.deckRulesRead.push(where.deckId);
        return fake.deckRules.get(where.deckId) ?? null;
      },
    },
    printingPin: { findMany: async () => fake.pins },
    collectionCard: { findMany: async () => [] },
    cardCache: {
      findUnique: async ({ where }: { where: { scryfallId: string } }) =>
        fake.cache.get(where.scryfallId) ?? null,
      upsert: async ({
        create,
      }: {
        create: { scryfallId: string; data: unknown; cachedAt: Date };
      }) => fake.cache.set(create.scryfallId, create),
      deleteMany: async () => ({ count: 0 }),
      count: async () => fake.cache.size,
    },
    deck: {
      findUnique: async () => fake.source.current,
      findFirst: async () => ({ format: "commander", cards: fake.held }),
      create: async ({ data }: { data: { cards: { create: unknown } } }) => {
        fake.forks.push(data);
        return { ...data, id: "fork-1", cards: data.cards.create };
      },
    },
    cardPackage: {
      findFirst: async () => ({
        cards: [
          packageCard("island-new", "Island", 5),
          packageCard("ring-new", "Sol Ring", 1),
        ],
      }),
    },
    $transaction: privateDeckTransaction({
      deck: {
        update: async () => {
          fake.versionSteps.count += 1;
        },
      },
      deckCard: {
        createMany: async ({ data }: { data: readonly unknown[] }) => {
          fake.added.push(...data);
          return { count: data.length };
        },
      },
    }),
  });
});
vi.mock(import("@/lib/auth/config"), () => ({
  auth: fake.auth,
  handlers: {
    GET: async () => new Response(null, { status: 200 }),
    POST: async () => new Response(null, { status: 200 }),
  },
}));

import { POST as applyPackage } from "./community/card-packages/[packageId]/apply/route";
import { POST as previewPackage } from "./community/card-packages/[packageId]/preview/route";
import { POST as forkDeck } from "./decks/[id]/fork/route";

const packageCard = (scryfallId: string, name: string, quantity: number) => ({
  scryfallId,
  name,
  quantity,
  colorIdentity: [],
  isBanned: false,
  isBasicLand: false,
});

const printing = (
  id: string,
  name: string,
  released_at: string,
  usd: string,
  type_line = "Artifact"
): ScryfallCard =>
  aScryfallCard({
    id,
    name,
    released_at,
    type_line,
    set: id.split("-")[1] ?? "",
    collector_number: "1",
    prices: { usd },
    legalities: { commander: "legal" },
  });

const CREATURE = "Legendary Creature — Cat";
const ISLAND = "Basic Land — Island";
const PRINTINGS: readonly ScryfallCard[] = [
  printing("cat-new", "Leading Cat", "2026-01-01", "1.00", CREATURE),
  printing("cat-old", "Leading Cat", "2001-01-01", "9.00", CREATURE),
  printing("ring-new", "Sol Ring", "2026-01-01", "1.50"),
  printing("ring-old", "Sol Ring", "1993-08-05", "3000.00"),
  printing("island-new", "Island", "2026-01-01", "0.10", ISLAND),
  printing("island-old", "Island", "1993-08-05", "20.00", ISLAND),
];

const storedRow = (
  scryfallId: string,
  name: string,
  facts: Readonly<Record<string, unknown>> = {}
) => ({
  id: `row-${scryfallId}`,
  scryfallId,
  name,
  manaCost: "",
  cmc: 0,
  typeLine: name === "Island" ? ISLAND : "",
  oracleText: "",
  power: null,
  toughness: null,
  colorIdentity: [],
  isGameChanger: false,
  isBanned: false,
  price: 1,
  imageUri: "",
  artCropUri: "",
  category: "other",
  quantity: 1,
  isCommander: false,
  isPartner: false,
  zone: "main",
  printingSource: "explicit",
  ...facts,
});

const SOURCE = {
  id: "source-1",
  name: "Cats",
  description: "",
  format: "commander",
  targetBracket: 3,
  commanderId: "cat-new",
  commanderName: "Leading Cat",
  partnerId: null,
  companionId: null,
  pairingType: "none",
  user: {
    id: "author",
    name: "Ana",
    username: "ana",
    moderationState: "visible",
  },
  cards: [
    storedRow("cat-new", "Leading Cat", {
      isCommander: true,
      category: "commander",
    }),
    storedRow("island-new", "Island", { quantity: 30, category: "land" }),
    storedRow("ring-new", "Sol Ring", {
      zone: "maybeboard",
      category: "ramp",
    }),
  ],
};

/** "The original": the oldest printing of each card. */
const OLDEST = { ...preferenceOf(DEFAULT_PRINTING_RULE), order: "oldest" };

const Identifiers = z.object({
  identifiers: z.array(z.object({ id: z.string() })),
});
let scryfall = fakeScryfallSearch(PRINTINGS);
const server = setupMsw(
  http.get("https://api.scryfall.com/cards/search", async ({ request }) => {
    const query = new URL(request.url).searchParams.get("q") ?? "";
    const answer = await scryfall.search(query);
    return answer.kind === "found"
      ? HttpResponse.json(answer.data)
      : new HttpResponse(null, { status: 400 });
  }),
  http.post(
    "https://api.scryfall.com/cards/collection",
    async ({ request }) => {
      const { identifiers } = Identifiers.parse(await request.json());
      const asked = new Set(identifiers.map(({ id }) => id));
      return HttpResponse.json({
        object: "list",
        not_found: [],
        data: PRINTINGS.filter(({ id }) => asked.has(id)),
      });
    }
  )
);

const post = (body?: unknown) =>
  new Request("http://localhost/", {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const fork = (body?: unknown) =>
  forkDeck(post(body), { params: Promise.resolve({ id: "source-1" }) });
const packageRoute = { params: Promise.resolve({ packageId: "package-1" }) };
const apply = (choice: Readonly<Record<string, unknown>> = {}) =>
  applyPackage(
    post({
      deckId: "deck-1",
      acceptedScryfallIds: ["island-new", "ring-new"],
      ...choice,
    }),
    packageRoute
  );

const savedFork = () => Fork.parse(fake.forks[0]);
/** The saved rows as `"<copies> <name> in <zone>: <printing> <reason>"`. */
const inWords = (rows: readonly unknown[]) =>
  z
    .array(Row)
    .parse(rows)
    .map(
      ({ quantity, name, zone, scryfallId, printingSource }) =>
        `${quantity} ${name} in ${zone}: ${scryfallId} ${printingSource}`
    );
const forkedRows = () => inWords(savedFork().cards.create);

const silenceScryfall = () => {
  vi.spyOn(logger, "warn").mockImplementation(() => undefined);
  server.use(
    http.get("https://api.scryfall.com/cards/search", () =>
      HttpResponse.error()
    )
  );
};

beforeEach(() => {
  fake.cache.clear();
  fake.rules.clear();
  fake.deckRules.clear();
  fake.deckRulesRead.length = 0;
  fake.pins.length = 0;
  fake.held.length = 0;
  fake.forks.length = 0;
  fake.added.length = 0;
  fake.versionSteps.count = 0;
  fake.source.current = SOURCE;
  fake.rules.set("kael", OLDEST);
  scryfall = fakeScryfallSearch(PRINTINGS);
  fake.auth.mockResolvedValue({ user: { id: "kael" } });
});

afterEach(() => vi.restoreAllMocks());

// Slice 10: the source's own rule is its owner's affair.
it("a fork follows its new owner's rule, and never reads the source deck's", async () => {
  fake.auth.mockResolvedValue({ user: { id: "fay" } });
  fake.rules.set("fay", OLDEST);
  fake.deckRules.set("source-1", preferenceOf(DEFAULT_PRINTING_RULE));

  const answer = await fork({ printings: "rule" });

  expect(forkedRows()[2]).toBe("1 Sol Ring in maybeboard: ring-old rule");
  expect(fake.deckRulesRead).toEqual([]);
  expect(savedFork()).not.toHaveProperty("printingRule");
  expect(await answer.json()).not.toHaveProperty("printingRule");
});

const FORK_AS_BEFORE = [
  "1 Leading Cat in main: cat-new explicit",
  "30 Island in main: island-new explicit",
  "1 Sol Ring in maybeboard: ring-new explicit",
];

describe("a fork", () => {
  it.each([undefined, {}, { printings: "source" }])(
    "keeps its source's printings for %j, and asks Scryfall nothing",
    async (body) => {
      const answer = await fork(body);

      expect(answer.status).toBe(201);
      expect(forkedRows()).toEqual(FORK_AS_BEFORE);
      expect(savedFork().commanderId).toBe("cat-new");
      expect(await answer.json()).not.toHaveProperty("printings");
      expect(scryfall.queries).toEqual([]);
    }
  );

  it("takes the printings of the player's rule on request, and nothing else changes", async () => {
    const answer = await fork({ printings: "rule" });

    expect(answer.status).toBe(201);
    expect(forkedRows()).toEqual([
      "1 Leading Cat in main: cat-old rule",
      "30 Island in main: island-old rule",
      "1 Sol Ring in maybeboard: ring-old rule",
    ]);
    const saved = savedFork();
    expect(
      saved.cards.create.map(({ price, category }) => [price, category])
    ).toEqual([
      [9, "commander"],
      [20, "land"],
      [3000, "ramp"],
    ]);
    // The deck's record of its commander's printing follows the row's.
    expect(saved).toMatchObject({
      commanderId: "cat-old",
      forkedFromDeckId: "source-1",
      forkedFromUserName: "Ana",
      isPublic: false,
    });
    expect(await answer.json()).toMatchObject({
      id: "fork-1",
      printings: {
        bySource: [
          {
            source: "rule",
            copies: 32,
            names: ["Leading Cat", "Island", "Sol Ring"],
          },
        ],
        undecided: [],
      },
    });
  });

  it("is what it was for a player who saved no rule, as often as they like", async () => {
    fake.rules.clear();

    const statuses = await Promise.all(
      Array.from({ length: 8 }, async () => {
        const answer = await fork({ printings: "rule" });
        expect(await answer.json()).not.toHaveProperty("printings");
        return answer.status;
      })
    );

    expect(new Set(statuses)).toEqual(new Set([201]));
    expect(forkedRows()).toEqual(FORK_AS_BEFORE);
    expect(scryfall.queries).toEqual([]);
  });

  it("writes nothing when Scryfall does not answer, and still copies with the source's printings", async () => {
    silenceScryfall();

    expect((await fork({ printings: "rule" })).status).toBe(424);
    expect(fake.forks).toEqual([]);

    expect((await fork({ printings: "source" })).status).toBe(201);
    expect(forkedRows()).toEqual(FORK_AS_BEFORE);
  });

  it.each([
    ["an unknown choice", { printings: "cheapest" }],
    [
      "a printing the page names",
      { printings: "rule", cards: [{ name: "Sol Ring", scryfallId: "x" }] },
    ],
  ])("refuses %s", async (_, body) => {
    expect((await fork(body)).status).toBe(400);
    expect(fake.forks).toEqual([]);
  });

  it("asks Scryfall nothing about a deck that is not public", async () => {
    fake.source.current = null;

    expect((await fork({ printings: "rule" })).status).toBe(404);
    expect(scryfall.queries).toEqual([]);
  });

  it("answers 429 past the limit of the rule, and still copies with the source's printings", async () => {
    fake.rules.set("restless", fake.rules.get("kael"));
    fake.auth.mockResolvedValue({ user: { id: "restless" } });

    const refused = await answerPastTheLimit("decks/[id]/fork", () =>
      fork({ printings: "rule" })
    );

    expect(refused.status).toBe(429);
    expect((await fork()).status).toBe(201);
  });
});

const PACKAGE_AS_BEFORE = [
  "5 Island in main: island-new source",
  "1 Sol Ring in main: ring-new source",
];

describe("a card package", () => {
  it("follows the player's rule by default, and says how the printings were chosen", async () => {
    const answer = await apply();

    expect(answer.status).toBe(200);
    expect(inWords(fake.added)).toEqual([
      "5 Island in main: island-old rule",
      "1 Sol Ring in main: ring-old rule",
    ]);
    expect(await answer.json()).toEqual({
      addedCount: 2,
      blockedCount: 0,
      printings: {
        bySource: [
          { source: "rule", copies: 6, names: ["Island", "Sol Ring"] },
        ],
        undecided: [],
      },
    });
  });

  it("keeps the package's printings on request", async () => {
    const answer = await apply({ printings: "source" });

    expect(await answer.json()).toEqual({ addedCount: 2, blockedCount: 0 });
    expect(inWords(fake.added)).toEqual(PACKAGE_AS_BEFORE);
    expect(scryfall.queries).toEqual([]);
  });

  it("is what it was for a player who saved no rule", async () => {
    fake.rules.clear();

    const answer = await apply();

    expect(await answer.json()).toEqual({ addedCount: 2, blockedCount: 0 });
    expect(inWords(fake.added)).toEqual(PACKAGE_AS_BEFORE);
    expect(scryfall.queries).toEqual([]);
  });

  it("keeps the package's printing when the deck holds the rule's in the same zone", async () => {
    fake.held.push(storedRow("island-old", "Island"));

    const answer = await apply();

    expect(inWords(fake.added)[0]).toBe("5 Island in main: island-new source");
    expect(await answer.json()).toMatchObject({
      printings: { undecided: [{ name: "Island", why: "twin" }] },
    });
  });

  it("adds nothing when Scryfall does not give the printings", async () => {
    silenceScryfall();

    expect((await apply()).status).toBe(424);
    expect(fake.added).toEqual([]);
    expect(fake.versionSteps.count).toBe(0);
  });

  it("refuses an unknown choice", async () => {
    expect((await apply({ printings: "cheapest" })).status).toBe(400);
    expect(fake.added).toEqual([]);
  });

  // Slice 10.
  it("follows the own rule of the deck it joins, also when its player saved none", async () => {
    // An account of its own: the route counts what each one asks.
    fake.auth.mockResolvedValue({ user: { id: "dora" } });
    fake.deckRules.set("deck-1", OLDEST);

    await apply();

    expect(inWords(fake.added)).toEqual([
      "5 Island in main: island-old rule",
      "1 Sol Ring in main: ring-old rule",
    ]);
  });

  it("tells the preview of the deck's own rule", async () => {
    fake.rules.clear();
    fake.deckRules.set("deck-1", OLDEST);

    const preview = await previewPackage(
      post({ deckId: "deck-1" }),
      packageRoute
    );

    expect(await preview.json()).toMatchObject({ hasPrintingRule: true });
  });

  it("tells the preview whether there is a rule to choose", async () => {
    const preview = async () =>
      (await previewPackage(post({ deckId: "deck-1" }), packageRoute)).json();

    expect(await preview()).toMatchObject({ hasPrintingRule: true });
    fake.rules.clear();
    expect(await preview()).toMatchObject({ hasPrintingRule: false });
  });
});

describe("a player who pinned the newest Sol Ring", () => {
  const pinRing = (scryfallId = "ring-new") =>
    fake.pins.push({ cardName: "Sol Ring", scryfallId });

  it("gets it in a copy under their rule, which chooses the other cards", async () => {
    pinRing();

    expect((await fork({ printings: "rule" })).status).toBe(201);

    expect(forkedRows()).toEqual([
      "1 Leading Cat in main: cat-old rule",
      "30 Island in main: island-old rule",
      "1 Sol Ring in maybeboard: ring-new pin",
    ]);
  });

  // The deck copied names the printing, which goes before a pin (2.1 and 3.3).
  it("does not get it in a copy that keeps the source's printings", async () => {
    pinRing("ring-old");

    await fork();

    expect(forkedRows()).toEqual(FORK_AS_BEFORE);
  });

  it("gets it in a package without a rule, whose other cards keep the package's printings", async () => {
    fake.rules.clear();
    pinRing("ring-old");

    const answer = await apply();

    expect(inWords(fake.added)).toEqual([
      "5 Island in main: island-new source",
      "1 Sol Ring in main: ring-old pin",
    ]);
    expect(await answer.json()).toMatchObject({
      printings: {
        bySource: [
          { source: "source", copies: 5, names: ["Island"] },
          { source: "pin", copies: 1, names: ["Sol Ring"] },
        ],
        undecided: [],
      },
    });
    expect(scryfall.queries).toEqual([]);
  });

  it("gets the package's printing, without a refusal, when Scryfall does not describe the pin", async () => {
    fake.rules.clear();
    pinRing("ring-unknown");

    expect((await apply()).status).toBe(200);
    expect(inWords(fake.added)).toEqual(PACKAGE_AS_BEFORE);
  });
});
