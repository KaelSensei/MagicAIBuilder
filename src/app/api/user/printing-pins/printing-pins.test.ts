// @vitest-environment node
/**
 * A player's pinned printings through their two routes (I-57 slice 11, requirements 5.2 and 5.3).
 *
 * Sociable from the routes to the network: MSW stands in for Scryfall, and the tables are in memory.
 * The session is faked; the 401 without one is pinned by `src/app/api/route-policy.test.ts`.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { MAX_PRINTING_PINS } from "@/lib/printing/printing-pin";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { answerPastTheLimit } from "@/test/route-budget";

interface PinRow {
  readonly userId: string;
  readonly oracleId: string;
  readonly cardName: string;
  readonly scryfallId: string;
  readonly setCode: string;
  readonly collectorNumber: string;
}

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  cache: new Map<string, { readonly data: unknown; readonly cachedAt: Date }>(),
  pins: new Map<string, PinRow>(),
  isTableMissing: { current: false },
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const table = () => {
    if (fake.isTableMissing.current) {
      throw Object.assign(new Error("no table"), { code: "P2021" });
    }
    return fake.pins;
  };
  const keyOf = ({ userId, oracleId }: Pick<PinRow, "userId" | "oracleId">) =>
    `${userId} ${oracleId}`;
  return stubPrisma(await importOriginal(), {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => where,
    },
    printingPin: {
      findMany: async ({ where }: { where: { userId: string } }) =>
        [...table().values()]
          .filter(({ userId }) => userId === where.userId)
          .toSorted((a, b) => a.cardName.localeCompare(b.cardName)),
      count: async ({
        where,
      }: {
        where: { userId: string; oracleId: { not: string } };
      }) =>
        [...table().values()].filter(
          ({ userId, oracleId }) =>
            userId === where.userId && oracleId !== where.oracleId.not
        ).length,
      upsert: async ({ create }: { create: PinRow }) => {
        table().set(keyOf(create), create);
        return { id: "row" };
      },
      deleteMany: async ({
        where,
      }: {
        where: { userId: string; scryfallId: string };
      }) => {
        for (const [key, row] of table()) {
          if (
            row.userId === where.userId &&
            row.scryfallId === where.scryfallId
          ) {
            fake.pins.delete(key);
          }
        }
      },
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

import { DELETE, PUT } from "./[scryfallId]/route";
import { GET } from "./route";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;
const sheet = (
  nth: number,
  name: string,
  oracle_id: string | undefined,
  facts: Partial<ScryfallCard> = {}
) =>
  aScryfallCard({
    id: id(nth),
    name,
    oracle_id,
    set: `s${nth}`,
    set_name: `Set ${nth}`,
    collector_number: `${nth}`,
    prices: { usd: "2.50", eur: "2.10" },
    image_uris: { grid: `https://cards.scryfall.io/grid/front/${nth}.webp` },
    ...facts,
  });

const RING = sheet(1, "Sol Ring", "oracle-ring");
const RING_FR = sheet(2, "Sol Ring", "oracle-ring", {
  lang: "fr",
  printed_name: "Anneau solaire",
});
/** One card printed on both sides: Scryfall gives its Oracle id on the sides only. */
const RING_REVERSIBLE = sheet(3, "Sol Ring // Sol Ring", undefined, {
  layout: "reversible_card",
  card_faces: [
    { name: "Sol Ring", oracle_id: "oracle-ring" },
    { name: "Sol Ring", oracle_id: "oracle-ring" },
  ],
});
const RING_ONLINE = sheet(4, "Sol Ring", "oracle-ring", { digital: true });
const DELVER = sheet(
  5,
  "Delver of Secrets // Insectile Aberration",
  "oracle-delver"
);
const GONE = id(99);
const CARDS = [RING, RING_FR, RING_REVERSIBLE, RING_ONLINE, DELVER];

const Identifiers = z.object({
  identifiers: z.array(z.object({ id: z.string() })),
});
let askedOfScryfall: string[][] = [];
const server = setupMsw(
  http.post(
    "https://api.scryfall.com/cards/collection",
    async ({ request }) => {
      const { identifiers } = Identifiers.parse(await request.json());
      const ids = identifiers.map((one) => one.id);
      askedOfScryfall.push(ids);
      return HttpResponse.json({
        object: "list",
        not_found: identifiers.filter((one) => one.id === GONE),
        data: CARDS.filter((card) => ids.includes(card.id)),
      });
    }
  )
);

const request = (method: string) =>
  new Request("http://localhost/", { method });
const at = (scryfallId: string) => ({
  params: Promise.resolve({ scryfallId }),
});
const pin = (scryfallId: string) => PUT(request("PUT"), at(scryfallId));
const unpin = (scryfallId: string) => DELETE(request("DELETE"), at(scryfallId));
const Pins = z.object({
  pins: z.array(z.record(z.string(), z.unknown())),
});
const listed = async () => Pins.parse(await (await GET()).json()).pins;
/** Each pin as `"<card>: <printing>"`. */
const inWords = async () =>
  (await listed()).map(
    ({ cardName, scryfallId }) => `${String(cardName)}: ${String(scryfallId)}`
  );
const signInAs = (userId: string) =>
  fake.auth.mockResolvedValue({ user: { id: userId } });

/** The limiter outlives a test, so each test is another player. */
let visit = 0;
beforeEach(() => {
  visit += 1;
  signInAs(`player-${visit}`);
  fake.cache.clear();
  fake.pins.clear();
  fake.isTableMissing.current = false;
  askedOfScryfall = [];
});
afterEach(() => vi.restoreAllMocks());

describe("pinning a printing", () => {
  it("answers what adding the card now gives, and lists the pin", async () => {
    const answer = await pin(RING.id);

    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({
      columns: {
        scryfallId: RING.id,
        imageUri: "https://cards.scryfall.io/grid/front/1.webp",
        artCropUri: expect.any(String),
        price: 2.5,
        priceEur: 2.1,
        printingSource: "pin",
      },
    });
    expect(await listed()).toEqual([
      expect.objectContaining({
        cardName: "Sol Ring",
        scryfallId: RING.id,
        setCode: "s1",
        setName: "Set 1",
        collectorNumber: "1",
        imageUri: "https://cards.scryfall.io/grid/front/1.webp",
        state: "served",
      }),
    ]);
  });

  it.each([
    ["in another language", RING_FR],
    ["reversible, which Scryfall names twice", RING_REVERSIBLE],
  ])("replaces the card's former pin by one %s", async (_, printing) => {
    await pin(RING.id);
    await pin(printing.id);

    expect(await inWords()).toEqual([`Sol Ring: ${printing.id}`]);
  });

  it("keeps the whole name of a double-faced card", async () => {
    await pin(DELVER.id);

    expect(await inWords()).toEqual([
      `Delver of Secrets // Insectile Aberration: ${DELVER.id}`,
    ]);
  });

  it.each([
    ["a printing Scryfall does not have", GONE],
    ["one that exists only in a video game", RING_ONLINE.id],
  ])("refuses %s, and keeps the former pin", async (_, scryfallId) => {
    await pin(RING.id);

    expect((await pin(scryfallId)).status).toBe(404);
    expect(await inWords()).toEqual([`Sol Ring: ${RING.id}`]);
  });

  it("saves nothing when Scryfall does not answer", async () => {
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    server.use(
      http.post("https://api.scryfall.com/cards/collection", () =>
        HttpResponse.error()
      )
    );

    expect((await pin(RING.id)).status).toBe(424);
    expect(fake.pins.size).toBe(0);
  });

  it("stops at the limit of an account, and still replaces a pin there", async () => {
    const userId = `player-${visit}`;
    await pin(RING.id);
    for (let nth = 1; nth < MAX_PRINTING_PINS; nth += 1) {
      const oracleId = `other-${nth}`;
      fake.pins.set(`${userId} ${oracleId}`, {
        userId,
        oracleId,
        cardName: oracleId,
        scryfallId: oracleId,
        setCode: "",
        collectorNumber: "",
      });
    }

    expect((await pin(DELVER.id)).status).toBe(409);
    expect((await pin(RING_FR.id)).status).toBe(200);
    expect(fake.pins.size).toBe(MAX_PRINTING_PINS);
  });

  it.each(["sol-ring", "../../decks", `${RING.id} OR 1=1`])(
    "refuses %s, which is no printing id, without asking Scryfall",
    async (scryfallId) => {
      expect((await pin(scryfallId)).status).toBe(400);
      expect((await unpin(scryfallId)).status).toBe(400);
      expect(askedOfScryfall).toEqual([]);
    }
  );
});

describe("removing a pin", () => {
  it("leaves the other pins, and can be done twice", async () => {
    await pin(RING.id);
    await pin(DELVER.id);

    expect((await unpin(RING.id)).status).toBe(204);
    expect((await unpin(RING.id)).status).toBe(204);

    expect(await inWords()).toEqual([
      `Delver of Secrets // Insectile Aberration: ${DELVER.id}`,
    ]);
  });

  it("does nothing to another player's pin of the same printing, nor lists it", async () => {
    await pin(RING.id);
    signInAs("rival");

    expect(await listed()).toEqual([]);
    expect((await unpin(RING.id)).status).toBe(204);

    signInAs(`player-${visit}`);
    expect(await inWords()).toEqual([`Sol Ring: ${RING.id}`]);
  });
});

describe("the list", () => {
  it("asks Scryfall for all the pins at once, and names one it no longer has", async () => {
    const userId = `player-${visit}`;
    for (const [oracleId, cardName, scryfallId] of [
      ["oracle-ring", "Sol Ring", RING.id],
      ["oracle-lost", "Lost Card", GONE],
      ["oracle-silent", "Silent Card", id(50)],
    ] as const) {
      fake.pins.set(`${userId} ${oracleId}`, {
        userId,
        oracleId,
        cardName,
        scryfallId,
        setCode: "abc",
        collectorNumber: "7",
      });
    }

    expect(await listed()).toMatchObject([
      { cardName: "Lost Card", state: "gone", setCode: "abc", imageUri: "" },
      { cardName: "Silent Card", state: "unknown", collectorNumber: "7" },
      { cardName: "Sol Ring", state: "served", setName: "Set 1" },
    ]);
    expect(askedOfScryfall).toHaveLength(1);
  });

  it("is empty before the table exists, and costs Scryfall nothing", async () => {
    fake.isTableMissing.current = true;

    expect(await listed()).toEqual([]);
    expect(askedOfScryfall).toEqual([]);
  });

  it("shares one limit with the pins", async () => {
    signInAs("restless");

    const refused = await answerPastTheLimit("user/printing-pins", () => GET());

    expect(refused.status).toBe(429);
    expect((await pin(RING.id)).status).toBe(429);
    expect((await unpin(RING.id)).status).toBe(429);
  });
});
