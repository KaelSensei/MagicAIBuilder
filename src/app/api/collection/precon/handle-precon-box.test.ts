/**
 * What `POST /api/collection/precon` answers and stores, with the real use cases, the real
 * catalogue rules and the in-memory store in place of PostgreSQL.
 */
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { MAX_COLLECTION_QUANTITY } from "@/lib/collection/row-limits";
import { aNewCard } from "@/lib/collection/import/testing/import-store-contract";
import {
  inMemoryImportStore,
  type InMemoryImportStore,
} from "@/lib/collection/import/testing/in-memory-import-store";
import { KEEN_ENGINEERING } from "@/lib/precon/foundations-commander/keen-engineering";
import { FOUNDATIONS_COMMANDER_PRECONS } from "@/lib/precon/foundations-commander/lists";
import type { PlatformCardReader } from "@/lib/scryfall/card-platform-lookup";
import { sampleCards } from "@/test/sample-cards";
import { preconBoxHandler, type PreconBoxPorts } from "./handle-precon-box";

const ME = "me";
const LIST = [KEEN_ENGINEERING.commander, ...KEEN_ENGINEERING.main];
const PRINTINGS = LIST.length;
const COMMANDER = KEEN_ENGINEERING.commander[0];
const BROODSTAR = "77c699c3-c534-4ffa-bcaf-63c221e49243";
const BOX = { precon: KEEN_ENGINEERING.id, version: 1 };
const ADD = { action: "add", ...BOX, before: [] };

let collections: InMemoryImportStore;
let requireAuth: PreconBoxPorts["requireAuth"];
let cards: PlatformCardReader;
let asked: string[][];

function post(
  body: unknown,
  admit: PreconBoxPorts["admit"] = async () => ({ allowed: true })
): Promise<Response> {
  const handle = preconBoxHandler({
    requireAuth,
    store: collections.store,
    catalogue: FOUNDATIONS_COMMANDER_PRECONS,
    cards,
    admit,
  });
  return handle(
    new Request("http://localhost/api/collection/precon", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

const mine = () => collections.rowsOf(ME);
const copies = () => mine().reduce((sum, { quantity }) => sum + quantity, 0);
const copiesOf = (id: string) =>
  mine().find((row) => row.scryfallId === id && !row.foil)?.quantity;
/** The non-foil counts as the browser sends them. */
const counts = () =>
  mine().flatMap(({ scryfallId, foil, quantity }) =>
    foil ? [] : [[scryfallId, quantity] as const]
  );

beforeEach(() => {
  collections = inMemoryImportStore();
  requireAuth = async () => ({ session: { user: { id: ME } } });
  asked = [];
  cards = {
    read: async (ids) => {
      asked.push([...ids]);
      return {
        kind: "read",
        cards: sampleCards(KEEN_ENGINEERING).filter(({ id }) =>
          ids.includes(id)
        ),
      };
    },
  };
});

describe("adding a precon's box", () => {
  it("stores its 100 cards, in its printings, non-foil, for the signed-in player", async () => {
    const response = await post(ADD);

    expect(response.status).toBe(200);
    expect(mine()).toHaveLength(PRINTINGS);
    expect(copies()).toBe(100);
    expect(mine().find((row) => row.scryfallId === COMMANDER)).toMatchObject({
      name: "Sai, Master Thopterist",
      foil: false,
      quantity: 1,
      condition: null,
    });
    expect(new Set(mine().map((row) => row.scryfallId))).toEqual(
      new Set(LIST.map(([id]) => id))
    );
  });

  it("reads the list from the catalogue, whatever list the request carries", async () => {
    await post({
      ...ADD,
      cards: [{ scryfallId: aNewCard().scryfallId, quantity: 50 }],
      userId: "someone-else",
    });

    expect(copies()).toBe(100);
    expect(copiesOf(aNewCard().scryfallId)).toBeUndefined();
    expect(collections.rowsOf("someone-else")).toEqual([]);
  });

  it("puts its copies on top of those held, and leaves the foil row and the other cards", async () => {
    const held = [
      aNewCard({ scryfallId: BROODSTAR, quantity: 3 }),
      aNewCard({ scryfallId: BROODSTAR, foil: true, quantity: 1 }),
      aNewCard(),
    ];
    for (const card of held) await collections.seedCard(ME, card);

    await post({ ...ADD, before: [[BROODSTAR, 3]] });

    expect(copiesOf(BROODSTAR)).toBe(4);
    expect(mine()).toContainEqual(held[1]);
    expect(mine()).toContainEqual(held[2]);
    expect(asked.flat()).not.toContain(BROODSTAR);
  });

  it("answers 409 to the same request sent twice, so the box is added once", async () => {
    await post(ADD);
    const again = await post(ADD);

    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ reason: "collection-changed" });
    expect(copies()).toBe(100);
  });

  it("adds a second box when the request names the copies of the first", async () => {
    await post(ADD);

    expect((await post({ ...ADD, before: counts() })).status).toBe(200);
    expect(copies()).toBe(200);
  });

  it("answers 503 and stores nothing when one new card cannot be read", async () => {
    cards = {
      read: async (ids) => ({
        kind: "read",
        cards: sampleCards(KEEN_ENGINEERING).filter(
          ({ id }) => ids.includes(id) && id !== BROODSTAR
        ),
      }),
    };

    expect((await post(ADD)).status).toBe(503);
    expect(mine()).toEqual([]);
  });

  it("answers 409 and stores nothing when one row cannot hold the copies", async () => {
    await collections.seedCard(
      ME,
      aNewCard({ scryfallId: BROODSTAR, quantity: MAX_COLLECTION_QUANTITY })
    );

    const response = await post({
      ...ADD,
      before: [[BROODSTAR, MAX_COLLECTION_QUANTITY]],
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "collection-full" });
    expect(mine()).toHaveLength(1);
  });

  it("answers 500 and leaves the collection as it was when a write fails", async () => {
    await collections.seedCard(
      ME,
      aNewCard({ scryfallId: BROODSTAR, quantity: 1 })
    );
    collections.failNextSetCounts();

    expect((await post({ ...ADD, before: [[BROODSTAR, 1]] })).status).toBe(500);
    expect(copies()).toBe(1);
  });
});

describe("taking a precon's box back", () => {
  const takeBack = (
    before: readonly (readonly [string, number])[],
    now = counts()
  ) => post({ action: "take-back", ...BOX, before, now });

  it("removes exactly what the add put in", async () => {
    const held = [aNewCard({ scryfallId: BROODSTAR, quantity: 3 }), aNewCard()];
    for (const card of held) await collections.seedCard(ME, card);
    const before = [[BROODSTAR, 3]] as const;
    await post({ ...ADD, before });

    expect((await takeBack(before)).status).toBe(200);
    expect(mine()).toEqual(held);
  });

  it("keeps the copies the player added since, and never goes below what they had", async () => {
    await collections.seedCard(
      ME,
      aNewCard({ scryfallId: BROODSTAR, quantity: 3 })
    );
    const before = [[BROODSTAR, 3]] as const;
    await post({ ...ADD, before });
    await collections.setCountElsewhere(ME, {
      scryfallId: BROODSTAR,
      foil: false,
      quantity: 2,
    });
    await collections.setCountElsewhere(ME, {
      scryfallId: COMMANDER,
      foil: false,
      quantity: 5,
    });

    await takeBack(before);

    expect(
      mine().map(({ scryfallId, quantity }) => [scryfallId, quantity])
    ).toEqual([
      [BROODSTAR, 2],
      [COMMANDER, 4],
    ]);
  });

  it("answers 409 to the same request sent twice, so nothing more is taken", async () => {
    await post(ADD);
    await collections.setCountElsewhere(ME, {
      scryfallId: COMMANDER,
      foil: false,
      quantity: 5,
    });
    const now = counts();
    await takeBack([], now);

    expect((await takeBack([], now)).status).toBe(409);
    expect(copiesOf(COMMANDER)).toBe(4);
  });
});

describe("what the route refuses", () => {
  it("answers 401 to a guest", async () => {
    requireAuth = async () => ({
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    expect((await post(ADD)).status).toBe(401);
    expect(mine()).toEqual([]);
  });

  it.each([
    [
      "a precon the catalogue does not hold",
      { ...ADD, precon: "no-such-deck" },
    ],
    ["a version the catalogue does not hold", { ...ADD, version: 2 }],
  ])("answers 404 to %s", async (_case, body) => {
    expect((await post(body)).status).toBe(404);
    expect(mine()).toEqual([]);
  });

  it.each([
    ["an unknown action", { ...ADD, action: "sell" }],
    ["a count below one", { ...ADD, before: [[BROODSTAR, 0]] }],
    [
      "a printing that is not a Scryfall id",
      { ...ADD, before: [["broodstar", 1]] },
    ],
    ["a taking back without the counts now", { ...ADD, action: "take-back" }],
    ["a body that is not JSON", "{"],
  ])("answers 400 to %s", async (_case, body) => {
    expect((await post(body)).status).toBe(400);
    expect(mine()).toEqual([]);
  });

  it("answers 429 to a player who asks too often", async () => {
    const response = await post(ADD, async () => ({
      allowed: false,
      retryAfterMs: 1_000,
    }));

    expect(response.status).toBe(429);
    expect(mine()).toEqual([]);
  });
});
