// @vitest-environment node
/**
 * `POST /api/printings/resolve` (I-57 slice 5): the printings of the signed-in
 * player's saved rule, their own copies first when it says so.
 *
 * Sociable from the route to the network: MSW stands in for Scryfall, with the
 * fake search over recorded printings behind it. The tables are in memory, and
 * the session is faked.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { logger } from "@/lib/logger";
import {
  preferenceOf,
  type PrintingPreferenceFields,
} from "@/lib/printing/printing-preference";
import { DEFAULT_PRINTING_RULE } from "@/lib/printing/printing-rule";
import { fakeScryfallSearch } from "@/lib/printing/testing/fake-scryfall-search";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { setupMsw } from "@/test/msw";
import { answerPastTheLimit } from "@/test/route-budget";

interface OwnedRow {
  readonly userId: string;
  readonly name: string;
  readonly scryfallId: string;
  readonly quantity: number;
}

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  cache: new Map<string, { readonly data: unknown; readonly cachedAt: Date }>(),
  rules: new Map<string, unknown>(),
  owned: new Array<unknown>(),
  pins: { rows: new Array<unknown>(), isTableMissing: false },
  /** The owner of each deck. */
  decks: new Map<string, string>(),
  deckRules: { byDeck: new Map<string, unknown>(), isTableMissing: false },
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    // The guard reads the account behind the session: any signed-in one exists.
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => where,
    },
    printingPreference: {
      findUnique: async ({ where }: { where: { userId: string } }) =>
        fake.rules.get(where.userId) ?? null,
    },
    deck: {
      findFirst: async ({
        where,
      }: {
        where: { id: string; userId: string };
      }) =>
        fake.decks.get(where.id) === where.userId ? { id: where.id } : null,
    },
    deckPrintingRule: {
      findFirst: async ({
        where,
      }: {
        where: { deckId: string; deck: { userId: string } };
      }) => {
        if (fake.deckRules.isTableMissing) {
          throw Object.assign(new Error("no table"), { code: "P2021" });
        }
        return fake.decks.get(where.deckId) === where.deck.userId
          ? (fake.deckRules.byDeck.get(where.deckId) ?? null)
          : null;
      },
    },
    printingPin: {
      findMany: async ({ where }: { where: { userId: string } }) => {
        if (fake.pins.isTableMissing) {
          throw Object.assign(new Error("no table"), { code: "P2021" });
        }
        return PinRows.parse(fake.pins.rows).filter(
          ({ userId }) => userId === where.userId
        );
      },
    },
    collectionCard: {
      findMany: async ({
        where,
      }: {
        where: { userId: string; name: { in: string[] } };
      }) =>
        owned().filter(
          (row) =>
            row.userId === where.userId &&
            where.name.in.includes(row.name) &&
            row.quantity > 0
        ),
    },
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
  });
});
vi.mock(import("@/lib/auth/config"), () => ({
  auth: fake.auth,
  handlers: {
    GET: async () => new Response(null, { status: 200 }),
    POST: async () => new Response(null, { status: 200 }),
  },
}));

import { POST } from "./route";

const OwnedRows = z.array(
  z.object({
    userId: z.string(),
    name: z.string(),
    scryfallId: z.string(),
    quantity: z.number(),
  })
);
const owned = (): readonly OwnedRow[] => OwnedRows.parse(fake.owned);
const PinRows = z.array(
  z.object({
    userId: z.string(),
    cardName: z.string(),
    scryfallId: z.string(),
  })
);

const printing = (
  name: string,
  id: string,
  facts: Partial<ScryfallCard>
): ScryfallCard => ({
  id,
  name,
  cmc: 1,
  type_line: "",
  color_identity: [],
  image_uris: {
    grid: `https://cards.scryfall.io/grid/front/${id}.webp`,
    art: `https://cards.scryfall.io/art/front/${id}.webp`,
  },
  ...facts,
});

const PRINTINGS: readonly ScryfallCard[] = [
  printing("Sol Ring", "sol-lea", {
    set: "lea",
    collector_number: "270",
    released_at: "1993-08-05",
    prices: { usd: "3000.00", eur: "2650.00" },
  }),
  printing("Sol Ring", "sol-c13", {
    set: "c13",
    collector_number: "259",
    released_at: "2013-11-01",
    prices: { usd: "1.20", eur: "1.05" },
  }),
  printing("Sol Ring", "sol-fdc", {
    set: "fdc",
    collector_number: "286",
    released_at: "2026-10-02",
    prices: { usd: "1.57" },
  }),
  printing("Delighted Halfling", "halfling-hoc", {
    set: "hoc",
    collector_number: "25",
    released_at: "2026-08-14",
    promo_types: ["universesbeyond"],
    prices: { usd: null },
  }),
  printing("Fire // Ice", "fire-apc", {
    layout: "split",
    set: "apc",
    collector_number: "128",
    released_at: "2001-06-04",
    prices: { usd: "1.00" },
  }),
  printing("Fire // Ice", "fire-dmr-fr", {
    layout: "split",
    lang: "fr",
    printed_name: "Feu // Glace",
    set: "dmr",
    collector_number: "215",
    released_at: "2023-01-13",
    prices: { usd: "0.50" },
  }),
  printing("Sol Ring", "sol-online", {
    set: "vma",
    collector_number: "284",
    released_at: "2014-06-16",
    digital: true,
    games: ["mtgo"],
  }),
];
/** A printing Scryfall says it does not have. */
const GONE = "sol-gone";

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
        not_found: identifiers.filter(({ id }) => id === GONE),
        data: PRINTINGS.filter(({ id }) => asked.has(id)),
      });
    }
  )
);

const OLDEST: PrintingPreferenceFields = {
  ...preferenceOf(DEFAULT_PRINTING_RULE),
  order: "oldest",
};

const resolve = (body: unknown) =>
  POST(
    new Request("http://localhost/api/printings/resolve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  );
const Answer = z.object({
  hasRule: z.boolean(),
  printings: z.array(
    z.object({
      name: z.string(),
      columns: z.object({ scryfallId: z.string(), printingSource: z.string() }),
    })
  ),
});
/** What each card came to, as `"<name>: <printing> <reason>"`. */
const decided = (...names: readonly string[]) => decidedFor({ names });
async function decidedFor(body: {
  readonly deckId?: string;
  readonly names: readonly string[];
}) {
  const answer = await resolve(body);
  expect(answer.status).toBe(200);
  return Answer.parse(await answer.json()).printings.map(
    ({ name, columns }) =>
      `${name}: ${columns.scryfallId} ${columns.printingSource}`
  );
}

const own = (userId: string, name: string, scryfallId: string, quantity = 1) =>
  fake.owned.push({ userId, name, scryfallId, quantity });

beforeEach(() => {
  fake.cache.clear();
  fake.rules.clear();
  fake.owned.length = 0;
  fake.pins.rows.length = 0;
  fake.pins.isTableMissing = false;
  fake.decks.clear();
  fake.deckRules.byDeck.clear();
  fake.deckRules.isTableMissing = false;
  fake.rules.set("kael", OLDEST);
  scryfall = fakeScryfallSearch(PRINTINGS);
  fake.auth.mockResolvedValue({ user: { id: "kael" } });
});

afterEach(() => vi.restoreAllMocks());

describe("a player who saved no rule", () => {
  it("gets none, not the product's default, and costs Scryfall nothing", async () => {
    fake.rules.clear();
    own("kael", "Sol Ring", "sol-c13");

    const answer = await resolve({ names: ["Sol Ring"] });

    expect(await answer.json()).toEqual({ hasRule: false, printings: [] });
    expect(scryfall.queries).toEqual([]);
  });
});

describe("the printings of a saved rule", () => {
  it("come as the columns of a deck row, and leave an unknown name out", async () => {
    const answer = await resolve({ names: ["Sol Ring", "No Such Card"] });

    expect(await answer.json()).toEqual({
      hasRule: true,
      printings: [
        {
          name: "Sol Ring",
          columns: {
            scryfallId: "sol-lea",
            imageUri: "https://cards.scryfall.io/grid/front/sol-lea.webp",
            artCropUri: "https://cards.scryfall.io/art/front/sol-lea.webp",
            price: 3000,
            priceEur: 2650,
            printingSource: "rule",
          },
        },
      ],
    });
  });

  it("say when only an excluded printing exists", async () => {
    expect(await decided("Delighted Halfling")).toEqual([
      "Delighted Halfling: halfling-hoc fallback",
    ]);
  });

  it("put an owned printing first, in the rule's order", async () => {
    own("kael", "Sol Ring", "sol-fdc");
    own("kael", "Sol Ring", "sol-c13");
    own("kael", "Sol Ring", "sol-lea", 0);
    own("somebody-else", "Sol Ring", "sol-lea");

    expect(await decided("Sol Ring", "Delighted Halfling")).toEqual([
      "Sol Ring: sol-c13 owned",
      "Delighted Halfling: halfling-hoc fallback",
    ]);
  });

  it("pass over the collection when the rule does not put it first", async () => {
    fake.rules.set("kael", { ...OLDEST, ownedFirst: false });
    own("kael", "Sol Ring", "sol-c13");

    expect(await decided("Sol Ring")).toEqual(["Sol Ring: sol-lea rule"]);
  });

  it("leave out an owned card Scryfall does not describe, rather than pass over the copy", async () => {
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    own("kael", "Sol Ring", "sol-c13");
    server.use(
      http.post("https://api.scryfall.com/cards/collection", () =>
        HttpResponse.error()
      )
    );

    expect(await decided("Sol Ring", "Delighted Halfling")).toEqual([
      "Delighted Halfling: halfling-hoc fallback",
    ]);
  });

  it("are none, in a 200, when Scryfall does not answer", async () => {
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    server.use(
      http.get("https://api.scryfall.com/cards/search", () =>
        HttpResponse.error()
      )
    );

    expect(await decided("Sol Ring")).toEqual([]);
  });
});

describe("a deck with a rule of its own", () => {
  const NEWEST = { ...OLDEST, order: "newest" } as const;
  const IN_SHOWCASE = { deckId: "showcase", names: ["Sol Ring"] };
  // An account of its own: the route counts what each one asks.
  beforeEach(() => {
    fake.auth.mockResolvedValue({ user: { id: "dora" } });
    fake.rules.set("dora", OLDEST);
    fake.decks.set("showcase", "dora").set("other", "dora");
    fake.deckRules.byDeck.set("showcase", NEWEST);
  });

  it("follows it in place of its owner's, which their other decks follow", async () => {
    expect(await decidedFor(IN_SHOWCASE)).toEqual(["Sol Ring: sol-fdc rule"]);
    expect(await decidedFor({ ...IN_SHOWCASE, deckId: "other" })).toEqual([
      "Sol Ring: sol-lea rule",
    ]);
  });

  it("follows it when its owner saved no rule, and no other deck does", async () => {
    fake.rules.clear();

    expect(await (await resolve(IN_SHOWCASE)).json()).toMatchObject({
      hasRule: true,
      printings: [{ columns: { scryfallId: "sol-fdc" } }],
    });
    const other = await resolve({ ...IN_SHOWCASE, deckId: "other" });
    expect(await other.json()).toEqual({ hasRule: false, printings: [] });
  });

  it("decides by its own word whether an owned copy goes first", async () => {
    own("dora", "Sol Ring", "sol-c13");
    fake.deckRules.byDeck.set("showcase", { ...NEWEST, ownedFirst: false });

    expect(await decidedFor(IN_SHOWCASE)).toEqual(["Sol Ring: sol-fdc rule"]);
    expect(await decidedFor({ ...IN_SHOWCASE, deckId: "other" })).toEqual([
      "Sol Ring: sol-c13 owned",
    ]);
  });

  it("gives way to a pin", async () => {
    pin("dora", "Sol Ring", "sol-c13");

    expect(await decidedFor(IN_SHOWCASE)).toEqual(["Sol Ring: sol-c13 pin"]);
  });

  it("is a missing deck to another player, as one that does not exist", async () => {
    fake.auth.mockResolvedValue({ user: { id: "kael" } });

    const stranger = await resolve(IN_SHOWCASE);
    const missing = await resolve({ ...IN_SHOWCASE, deckId: "nowhere" });

    expect(stranger.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(await stranger.json()).toEqual(await missing.json());
    expect(scryfall.queries).toEqual([]);
  });

  it("follows its owner's rule while the table does not exist", async () => {
    fake.deckRules.isTableMissing = true;

    expect(await decidedFor(IN_SHOWCASE)).toEqual(["Sol Ring: sol-lea rule"]);
  });
});

const pin = (userId: string, cardName: string, scryfallId: string) =>
  fake.pins.rows.push({ userId, cardName, scryfallId });

describe("a pinned printing", () => {
  // An account of its own: the route counts what each one asks.
  beforeEach(() => {
    fake.rules.set("mina", OLDEST);
    fake.auth.mockResolvedValue({ user: { id: "mina" } });
  });

  it("goes before an owned one and before the rule, for its card and its player only", async () => {
    pin("mina", "Sol Ring", "sol-fdc");
    pin("somebody-else", "Delighted Halfling", "sol-c13");
    own("mina", "Sol Ring", "sol-c13");

    expect(await decided("Sol Ring", "Delighted Halfling")).toEqual([
      "Sol Ring: sol-fdc pin",
      "Delighted Halfling: halfling-hoc fallback",
    ]);
  });

  it("is given to a player who saved no rule, whose other cards get no answer", async () => {
    fake.rules.clear();
    pin("mina", "Sol Ring", "sol-c13");
    own("mina", "Delighted Halfling", "halfling-hoc");

    const answer = await resolve({
      names: ["Sol Ring", "Delighted Halfling"],
    });

    expect(await answer.json()).toEqual({
      hasRule: false,
      pins: { lost: [] },
      printings: [
        {
          name: "Sol Ring",
          columns: expect.objectContaining({
            scryfallId: "sol-c13",
            price: 1.2,
            priceEur: 1.05,
            printingSource: "pin",
          }),
        },
      ],
    });
    expect(scryfall.queries).toEqual([]);
  });

  it.each(["Fire // Ice", "Fire", "fire // ice"])(
    "is found for %s, a split card pinned in French",
    async (name) => {
      pin("mina", "Fire // Ice", "fire-dmr-fr");

      expect(await decided(name)).toEqual([`${name}: fire-dmr-fr pin`]);
    }
  );

  it("is not the pin of a card that has its name on the back", async () => {
    pin("mina", "Fire // Ice", "fire-apc");

    expect(await decided("Ice")).toEqual([]);
  });

  it("is found for the two names of a reversible printing", async () => {
    pin("mina", "Sol Ring", "sol-c13");

    expect(await decided("Sol Ring // Sol Ring")).toEqual([
      "Sol Ring // Sol Ring: sol-c13 pin",
    ]);
  });

  it("costs one request to Scryfall for a whole list, and none the next time", async () => {
    pin("mina", "Sol Ring", "sol-c13");
    pin("mina", "Fire // Ice", "fire-apc");
    const asked: unknown[] = [];
    server.events.on("request:start", ({ request }) => {
      if (request.url.includes("scryfall")) asked.push(request.url);
    });

    await decided("Sol Ring", "Fire // Ice");
    await decided("Fire // Ice", "Sol Ring");

    expect(asked).toEqual(["https://api.scryfall.com/cards/collection"]);
  });

  it.each([
    ["Scryfall no longer has", GONE],
    ["exists only in a video game", "sol-online"],
  ])("that %s leaves its card to the rule, and is named", async (_, id) => {
    pin("mina", "Sol Ring", id);

    const answer = await resolve({ names: ["Sol Ring"] });

    expect(await answer.json()).toMatchObject({
      pins: { lost: ["Sol Ring"] },
      printings: [
        { columns: { scryfallId: "sol-lea", printingSource: "rule" } },
      ],
    });
  });

  it("Scryfall gives no answer for is not passed over: the card gets no answer", async () => {
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    pin("mina", "Sol Ring", "sol-c13");
    server.use(
      http.post("https://api.scryfall.com/cards/collection", () =>
        HttpResponse.error()
      )
    );

    expect(await decided("Sol Ring")).toEqual([]);
  });

  it("does not exist before the table does: the rule answers as before", async () => {
    fake.pins.isTableMissing = true;

    expect(await decided("Sol Ring")).toEqual(["Sol Ring: sol-lea rule"]);
  });
});

describe("a request that is refused", () => {
  it.each([
    ["no name", { names: [] }],
    ["more than a hundred names", { names: Array(101).fill("Sol Ring") }],
    ["another account's id", { names: ["Sol Ring"], userId: "victim" }],
  ])("asks Scryfall nothing for %s", async (_, body) => {
    expect((await resolve(body)).status).toBe(400);
    expect(scryfall.queries).toEqual([]);
  });

  it("asks nothing without a session", async () => {
    fake.auth.mockResolvedValue(null);

    expect((await resolve({ names: ["Sol Ring"] })).status).toBe(401);
    expect(scryfall.queries).toEqual([]);
  });

  it("answers 429 past the limit of one account, not of another", async () => {
    const resolveAs = (id: string) => {
      fake.auth.mockResolvedValue({ user: { id } });
      return resolve({});
    };

    const refused = await answerPastTheLimit("printings/resolve", () =>
      resolveAs("restless")
    );

    expect(refused.status).toBe(429);
    expect((await resolveAs("somebody-else")).status).toBe(400);
  });
});
