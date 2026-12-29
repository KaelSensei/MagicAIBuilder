// @vitest-environment node
/**
 * The printings of a wanted list as Scryfall and the shared card cache give them (I-56 slice 1): MSW
 * stands in for Scryfall, and the cache table is in memory.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { cardCacheRowKey } from "@/lib/scryfall/shared-cache-keys";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";

const fake = vi.hoisted(() => ({
  cache: new Map<
    string,
    {
      readonly scryfallId: string;
      readonly data: unknown;
      readonly cachedAt: Date;
    }
  >(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    cardCache: {
      findUnique: async ({ where }: { where: { scryfallId: string } }) =>
        fake.cache.get(where.scryfallId) ?? null,
      findMany: async ({
        where,
      }: {
        where: { scryfallId: { in: string[] } };
      }) => where.scryfallId.in.flatMap((key) => fake.cache.get(key) ?? []),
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

import { scryfallPrintings } from "./scryfall-printings";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;
const RING = aScryfallCard({
  id: id(1),
  oracle_id: "oracle-ring",
  name: "Sol Ring",
  set: "cmm",
  collector_number: "396",
});
const ONLINE = { ...RING, id: id(2), digital: true };
/** One card on both sides: Scryfall gives its Oracle id on the sides only. */
const REVERSIBLE = aScryfallCard({
  id: id(3),
  oracle_id: undefined,
  name: "Sol Ring // Sol Ring",
  card_faces: [
    { name: "Sol Ring", oracle_id: "oracle-ring" },
    { name: "Sol Ring", oracle_id: "oracle-ring" },
  ],
});
const NAMELESS = aScryfallCard({ id: id(4), oracle_id: undefined });
const GONE = id(9);

const Asked = z.object({ identifiers: z.array(z.object({ id: z.string() })) });
let requests: string[][] = [];
const server = setupMsw(
  http.post(
    "https://api.scryfall.com/cards/collection",
    async ({ request }) => {
      const { identifiers } = Asked.parse(await request.json());
      const ids = identifiers.map((one) => one.id);
      requests.push(ids);
      return HttpResponse.json({
        object: "list",
        not_found: identifiers.filter((one) => one.id === GONE),
        data: [RING, ONLINE, REVERSIBLE, NAMELESS].filter((card) =>
          ids.includes(card.id)
        ),
      });
    }
  )
);

const NOW = new Date("2026-12-28T12:00:00.000Z");
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  fake.cache.clear();
  requests = [];
});
afterEach(() => {
  vi.useRealTimers();
});

describe("reading the printings of a wanted list", () => {
  it("asks Scryfall once for them all, each once, and says when", async () => {
    const readingOf = await scryfallPrintings.read([
      RING.id,
      RING.id,
      REVERSIBLE.id,
    ]);

    expect(readingOf(RING.id)).toMatchObject({
      facts: { state: "served", pricedAt: NOW.toISOString() },
      printing: { oracleId: "oracle-ring", collectorNumber: "396" },
    });
    expect(readingOf(REVERSIBLE.id)).toMatchObject({
      printing: { oracleId: "oracle-ring", cardName: "Sol Ring" },
    });
    expect(requests).toEqual([[RING.id, REVERSIBLE.id]]);
  });

  it("asks nothing for a printing read that day, and keeps the date its prices were read", async () => {
    const cachedAt = new Date("2026-12-27T20:00:00.000Z");
    const scryfallId = cardCacheRowKey(RING.id);
    fake.cache.set(scryfallId, { scryfallId, data: RING, cachedAt });

    const readingOf = await scryfallPrintings.read([RING.id]);

    expect(readingOf(RING.id).facts).toMatchObject({
      pricedAt: cachedAt.toISOString(),
    });
    expect(requests).toEqual([]);
  });

  it("calls gone what is on no paper, unknown to Scryfall or without a card identity", async () => {
    const ids = [ONLINE.id, GONE, NAMELESS.id];
    const readingOf = await scryfallPrintings.read(ids);

    expect(ids.map((each) => readingOf(each))).toEqual(
      ids.map(() => ({ facts: { state: "gone" } }))
    );
  });

  it("cannot tell when Scryfall does not answer", async () => {
    server.use(
      http.post("https://api.scryfall.com/cards/collection", () =>
        HttpResponse.json({}, { status: 503 })
      )
    );

    const readingOf = await scryfallPrintings.read([RING.id]);

    expect(readingOf(RING.id)).toEqual({ facts: { state: "unknown" } });
  });

  it("asks nothing for an empty list", async () => {
    await scryfallPrintings.read([]);

    expect(requests).toEqual([]);
  });
});
