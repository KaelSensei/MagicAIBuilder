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
    prices: { usd: "3000.00" },
  }),
  printing("Sol Ring", "sol-c13", {
    set: "c13",
    collector_number: "259",
    released_at: "2013-11-01",
    prices: { usd: "1.20" },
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
];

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
async function decided(...names: readonly string[]) {
  const answer = await resolve({ names });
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
