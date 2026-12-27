// @vitest-environment node
/**
 * `POST /api/printings/preview` (I-57 requirement 7.2): what a rule gives to
 * three cards, before it is saved.
 *
 * Sociable from the route to the network: MSW stands in for Scryfall, with the
 * fake search over recorded printings behind it. The card cache's table is in
 * memory, and the session is faked.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import type { PrintingPreferenceFields } from "@/lib/printing/printing-preference";
import { fakeScryfallSearch } from "@/lib/printing/testing/fake-scryfall-search";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { setupMsw } from "@/test/msw";
import { answerPastTheLimit } from "@/test/route-budget";

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  rows: new Map<string, { readonly data: unknown; readonly cachedAt: Date }>(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    // The guard reads the account behind the session: any signed-in one exists.
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => where,
    },
    cardCache: {
      findUnique: async ({ where }: { where: { scryfallId: string } }) =>
        fake.rows.get(where.scryfallId) ?? null,
      upsert: async ({
        create,
      }: {
        create: { scryfallId: string; data: unknown; cachedAt: Date };
      }) => fake.rows.set(create.scryfallId, create),
      deleteMany: async () => ({ count: 0 }),
      count: async () => fake.rows.size,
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

const card = (
  name: string,
  id: string,
  facts: Partial<ScryfallCard>
): ScryfallCard => ({
  id,
  name,
  cmc: 1,
  type_line: "",
  color_identity: [],
  image_uris: { grid: `https://cards.scryfall.io/grid/front/${id}.webp` },
  ...facts,
});

/** Facts recorded from Scryfall on 2026-12-27; the ids are shortened. */
const PRINTINGS: readonly ScryfallCard[] = [
  card("Sol Ring", "sol-fdc", {
    set: "fdc",
    set_name: "Foundations Commander",
    collector_number: "286",
    released_at: "2026-10-02",
    prices: { usd: "1.57" },
  }),
  card("Sol Ring", "sol-sld", {
    set: "sld",
    set_name: "Secret Lair Drop",
    collector_number: "2587",
    released_at: "2026-12-16",
    border_color: "borderless",
    prices: { usd: "19.99" },
  }),
  card("Lightning Bolt", "bolt-fdc", {
    set: "fdc",
    set_name: "Foundations Commander",
    collector_number: "163",
    released_at: "2026-10-02",
    prices: { usd: "1.11" },
  }),
  card("Delighted Halfling", "halfling-hoc", {
    set: "hoc",
    set_name: "The Hobbit Commander",
    collector_number: "25",
    released_at: "2026-08-14",
    promo_types: ["universesbeyond"],
    prices: { usd: null },
  }),
];

let scryfall = fakeScryfallSearch(PRINTINGS);
const server = setupMsw(
  http.get("https://api.scryfall.com/cards/search", async ({ request }) => {
    const { searchParams } = new URL(request.url);
    // English printings only: another language is an open question of I-57.
    if (searchParams.get("include_multilingual") === "true") {
      return new HttpResponse(null, { status: 400 });
    }
    const query = searchParams.get("q") ?? "";
    const answer = await scryfall.search(query);
    return answer.kind === "found"
      ? HttpResponse.json(answer.data)
      : new HttpResponse(null, { status: 400 });
  })
);

const NEWEST: PrintingPreferenceFields = {
  order: "newest",
  frame: null,
  excludeUniversesBeyond: true,
  excludeSecretLair: true,
  excludeTheList: true,
  excludePromo: true,
  ownedFirst: true,
};

const preview = (body: unknown) =>
  POST(
    new Request("http://localhost/api/printings/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  );

beforeEach(() => {
  fake.rows.clear();
  scryfall = fakeScryfallSearch(PRINTINGS);
  fake.auth.mockResolvedValue({ user: { id: "kael" } });
});

afterEach(() => vi.restoreAllMocks());

describe("the preview of a rule", () => {
  it("gives each card its printing, and names what a fallback breaks", async () => {
    const answer = await preview(NEWEST);

    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({
      cards: [
        {
          kind: "chosen",
          name: "Sol Ring",
          imageUri: "https://cards.scryfall.io/grid/front/sol-fdc.webp",
          setCode: "fdc",
          setName: "Foundations Commander",
          collectorNumber: "286",
          priceUsd: 1.57,
          treatments: [],
          brokenExclusions: [],
        },
        expect.objectContaining({ name: "Lightning Bolt", setCode: "fdc" }),
        expect.objectContaining({
          kind: "chosen",
          name: "Delighted Halfling",
          priceUsd: null,
          treatments: ["universesBeyond"],
          brokenExclusions: ["universesBeyond"],
        }),
      ],
    });
  });

  it("asks Scryfall nothing the second time", async () => {
    await preview(NEWEST);
    const asked = scryfall.queries.length;

    const again = await preview(NEWEST);

    expect(asked).toBeGreaterThan(0);
    expect(scryfall.queries).toHaveLength(asked);
    expect(again.status).toBe(200);
  });

  it("still answers, card by card, when Scryfall does not", async () => {
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    server.use(
      http.get("https://api.scryfall.com/cards/search", () =>
        HttpResponse.error()
      )
    );

    const answer = await preview(NEWEST);

    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({
      cards: ["Sol Ring", "Lightning Bolt", "Delighted Halfling"].map(
        (name) => ({ kind: "unavailable", name })
      ),
    });
  });
});

describe("a preview that is refused", () => {
  it("asks Scryfall nothing for half a rule", async () => {
    expect((await preview({ order: "newest" })).status).toBe(400);
    expect(scryfall.queries).toEqual([]);
  });

  it("asks nothing without a session", async () => {
    fake.auth.mockResolvedValue(null);

    expect((await preview(NEWEST)).status).toBe(401);
    expect(scryfall.queries).toEqual([]);
  });

  it("answers 429 past the limit of one account, not of another", async () => {
    const previewAs = (id: string) => {
      fake.auth.mockResolvedValue({ user: { id } });
      return preview({});
    };

    const refused = await answerPastTheLimit("printings/preview", () =>
      previewAs("restless")
    );

    expect(refused.status).toBe(429);
    expect(Number(refused.retryAfter)).toBeGreaterThan(0);
    expect((await previewAs("somebody-else")).status).toBe(400);
  });
});
