// @vitest-environment node
/**
 * The wanted list over HTTP (I-56 slice 1): the real use cases on the in-memory store, behind the
 * handlers of the three routes. `route-policy.test.ts` pins that the wired routes refuse a guest.
 */
import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { inMemoryPrintings } from "@/lib/collection/wanted/testing/in-memory-printings";
import { inMemoryWantedItemStore } from "@/lib/collection/wanted/testing/in-memory-wanted-item-store";
import { makeWantedList } from "@/lib/collection/wanted/wanted-list";
import type { WantedItemStore } from "@/lib/collection/wanted/wanted-item-store";
import { logger } from "@/lib/logger";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  wantedItemHandlers,
  wantedItemsHandlers,
  wantedPlaceHandlers,
  type WantedRoutePorts,
} from "./wanted-items-handlers";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;
const RING = aScryfallCard({ id: id(10), oracle_id: "ring", name: "Sol Ring" });
const BOLT = aScryfallCard({ id: id(11), oracle_id: "bolt", name: "Bolt" });
const UNANSWERED = id(98);

/** The routes with one session, over a list that others may share. */
function routes(
  store: WantedItemStore,
  {
    userId = "ana",
    ...ports
  }: Partial<WantedRoutePorts> & { readonly userId?: string } = {}
) {
  const spent: string[] = [];
  const spend = (name: string) => async (subject: string) => {
    spent.push(`${name} ${subject}`);
    return { allowed: true } as const;
  };
  const user = {
    id: userId,
    createdAt: new Date("2026-12-25T09:00:00.000Z"),
    onboardingDone: true,
  };
  const all: WantedRoutePorts = {
    requireAuth: async () => ({ session: { user } }),
    list: makeWantedList({
      store,
      printings: inMemoryPrintings([RING, BOLT], [UNANSWERED]),
    }),
    spendRead: spend("cards"),
    spendEdit: spend("edit"),
    ...ports,
  };
  const items = wantedItemsHandlers(all);
  const item = wantedItemHandlers(all);
  const place = wantedPlaceHandlers(all);
  const url = "http://localhost/api/wishlist/items";
  const send = (method: string, body: unknown) =>
    new Request(url, { method, body: JSON.stringify(body) });
  const at = (itemId: string) => ({ params: Promise.resolve({ id: itemId }) });
  const answer = async (response: Response) => ({
    status: response.status,
    body: response.status === 204 ? null : await response.json(),
    cache: response.headers.get("Cache-Control"),
  });
  return {
    spent,
    get: async (query = "") =>
      answer(await items.GET(new Request(`${url}${query}`))),
    post: async (body: unknown) => answer(await items.POST(send("POST", body))),
    patch: async (itemId: string, body: unknown) =>
      answer(await item.PATCH(send("PATCH", body), at(itemId))),
    remove: async (itemId: string) =>
      answer(await item.DELETE(send("DELETE", {}), at(itemId))),
    put: async (itemId: string, body: unknown) =>
      answer(await place.PUT(send("PUT", body), at(itemId))),
  };
}

let store: WantedItemStore;
beforeEach(() => {
  store = inMemoryWantedItemStore().store;
});
afterEach(() => {
  vi.restoreAllMocks();
});
const itemsOf = async (userId = "ana") =>
  (await store.page(userId, { after: null, limit: 50 })).items;

describe("the wanted list over HTTP", () => {
  it("adds a card, says when it was listed already, and reads the list, for no cache to keep", async () => {
    const { get, post } = routes(store);

    const added = await post({ scryfallId: RING.id.toUpperCase() });
    expect(added).toMatchObject({
      status: 201,
      body: { kind: "added", row: { item: { quantity: 1, forGifts: true } } },
    });
    expect(await post({ scryfallId: RING.id })).toMatchObject({
      status: 200,
      body: { kind: "listed", item: added.body.row.item },
    });
    expect(await get()).toMatchObject({
      status: 200,
      body: { rows: [added.body.row], total: 1, next: null },
      cache: "private, no-store",
    });
  });

  it("reads on from a place, and refuses one that is none", async () => {
    const { get, post } = routes(store);
    await post({ scryfallId: RING.id });
    await post({ scryfallId: BOLT.id });
    const [first] = await itemsOf();

    const { body } = await get(`?after=${first.position}`);
    expect(body.rows).toHaveLength(1);
    expect(body.rows[0].item.cardName).toBe("Sol Ring");
    for (const after of ["", "x", "1.5", "9999999999"]) {
      expect((await get(`?after=${after}`)).status).toBe(400);
    }
  });

  it.each([
    { quantity: 0 },
    { quantity: 100 },
    { quantity: 1.5 },
    { quantity: "2" },
    { strictness: "roughly" },
    { finish: "glossy" },
    { language: "tlh" },
    { minCondition: "DMG" },
    { priority: "urgent" },
    { forGifts: "yes" },
    { scryfallId: "not-an-id" },
    { note: "for my birthday" },
    { userId: "bo" },
    { cardName: "Black Lotus" },
  ])(
    "refuses %j, on an add and on a change, and stores nothing of it",
    async (bad) => {
      const { patch, post } = routes(store);
      await post({ scryfallId: RING.id });
      const before = await itemsOf();

      expect((await post({ scryfallId: BOLT.id, ...bad })).status).toBe(400);
      expect((await patch(before[0].id, bad)).status).toBe(400);
      expect(await itemsOf()).toEqual(before);
    }
  );

  it("takes one item at a time, and both ends of the quantity", async () => {
    const { patch, post } = routes(store);

    expect((await post([{ scryfallId: RING.id }])).status).toBe(400);
    expect((await post({ scryfallId: RING.id, quantity: 99 })).status).toBe(
      201
    );
    const [item] = await itemsOf();
    expect((await patch(item.id, { quantity: 1 })).status).toBe(200);
    expect((await patch(item.id, {})).status).toBe(400);
  });

  it.each([
    [404, "gone", id(99)],
    [424, "unknown", UNANSWERED],
  ])(
    "answers %i, %s, for such a printing",
    async (status, reason, scryfallId) => {
      const { patch, post } = routes(store);
      expect(await post({ scryfallId })).toMatchObject({
        status,
        body: { reason },
      });

      await post({ scryfallId: RING.id });
      const [item] = await itemsOf();
      expect(await patch(item.id, { scryfallId })).toMatchObject({
        status,
        body: { reason },
      });
    }
  );

  it("answers 409 for another card's printing, for a wish listed already and for an item that never rests", async () => {
    const { patch, post } = routes(store);
    await post({ scryfallId: RING.id, finish: "foil" });
    await post({ scryfallId: RING.id });
    const [item] = await itemsOf();
    const busy = routes({ ...store, change: async () => "stale" });

    expect(await patch(item.id, { scryfallId: BOLT.id })).toMatchObject({
      status: 409,
      body: { reason: "otherCard" },
    });
    expect(await patch(item.id, { finish: "foil" })).toMatchObject({
      status: 409,
      body: { reason: "sameWish" },
    });
    expect(await busy.patch(item.id, { quantity: 2 })).toMatchObject({
      status: 409,
      body: { reason: "busy" },
    });
  });

  it("answers alike for another player's item, one that never was and an id of no shape, and touches none", async () => {
    await routes(store).post({ scryfallId: RING.id });
    const before = await itemsOf();
    const bo = routes(store, { userId: "bo" });

    for (const itemId of [before[0].id, "never-was", "%00 ../"]) {
      expect(await bo.patch(itemId, { quantity: 2 })).toMatchObject({
        status: 404,
        body: { reason: "notFound" },
      });
      expect(await bo.put(itemId, { after: null })).toMatchObject({
        status: 404,
        body: { reason: "notFound" },
      });
      expect((await bo.remove(itemId)).status).toBe(204);
    }
    expect(await itemsOf()).toEqual(before);
  });

  it("moves an item after another, or first, and nothing for one that is not there", async () => {
    const { post, put } = routes(store);
    await post({ scryfallId: RING.id });
    await post({ scryfallId: BOLT.id });
    const [bolt, ring] = await itemsOf();
    const order = async () => (await itemsOf()).map((item) => item.id);

    expect((await put(bolt.id, { after: ring.id })).status).toBe(204);
    expect(await order()).toEqual([ring.id, bolt.id]);
    expect((await put(ring.id, { after: "gone" })).status).toBe(404);
    expect((await put(ring.id, {})).status).toBe(400);
    expect((await put(ring.id, { after: 3 })).status).toBe(400);
    expect(await order()).toEqual([ring.id, bolt.id]);
    expect((await put(bolt.id, { after: null })).status).toBe(204);
    expect(await order()).toEqual([bolt.id, ring.id]);
  });

  it("removes an item and puts it back with what it said, where it stood", async () => {
    const { post, remove } = routes(store);
    await post({ scryfallId: RING.id, quantity: 3, forGifts: false });
    await post({ scryfallId: BOLT.id });
    const [bolt, ring] = await itemsOf();

    expect((await remove(ring.id)).status).toBe(204);
    expect((await remove(ring.id)).status).toBe(204);
    expect(await itemsOf()).toEqual([bolt]);

    await post({
      scryfallId: ring.scryfallId,
      quantity: 3,
      forGifts: false,
      after: bolt.id,
    });
    const { id: _id, position: _position, ...said } = ring;
    expect((await itemsOf())[1]).toMatchObject(said);
  });

  it("counts what may ask Scryfall apart from the plain edits", async () => {
    const { get, patch, post, put, remove, spent } = routes(store);
    await get();
    await post({ scryfallId: RING.id });
    const [item] = await itemsOf();
    await patch(item.id, { quantity: 2 });
    await patch(item.id, { scryfallId: RING.id });
    await put(item.id, { after: null });
    await remove(item.id);

    expect(spent).toEqual([
      "cards ana",
      "cards ana",
      "edit ana",
      "cards ana",
      "edit ana",
      "edit ana",
    ]);
  });

  it("answers 429 over a budget, and does nothing", async () => {
    const over = async () => ({ allowed: false, retryAfterMs: 2000 }) as const;
    const { get, patch, post, put, remove } = routes(store, {
      spendRead: over,
      spendEdit: over,
    });
    await routes(store).post({ scryfallId: RING.id });
    const before = await itemsOf();
    const { id: itemId } = before[0];

    for (const { status } of [
      await get(),
      await post({ scryfallId: BOLT.id }),
      await patch(itemId, { quantity: 2 }),
      await put(itemId, { after: null }),
      await remove(itemId),
    ]) {
      expect(status).toBe(429);
    }
    expect(await itemsOf()).toEqual(before);
  });

  it("refuses a visitor who is not signed in", async () => {
    const guest = routes(store, {
      requireAuth: async () => ({
        error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      }),
    });

    expect((await guest.get()).status).toBe(401);
    expect((await guest.post({ scryfallId: RING.id })).status).toBe(401);
    expect((await guest.patch("a", { quantity: 2 })).status).toBe(401);
    expect((await guest.put("a", { after: null })).status).toBe(401);
    expect((await guest.remove("a")).status).toBe(401);
    expect(guest.spent).toEqual([]);
  });

  it.each([
    [503, { reason: "notReady" }, "P2021"],
    [503, { reason: "notReady" }, "P2022"],
    [500, {}, "P1001"],
  ])(
    "answers %i, %j, when the database says %s",
    async (status, body, code) => {
      const logged = vi.spyOn(logger, "error").mockReturnValue();
      vi.spyOn(logger, "warn").mockReturnValue();
      const fail = async () => {
        throw Object.assign(new Error("database"), { code });
      };
      const { get, post } = routes({ ...store, page: fail, add: fail });

      expect(await get()).toMatchObject({ status, body });
      expect(await post({ scryfallId: RING.id })).toMatchObject({
        status,
        body,
      });
      // A migration that waits is no failure to report.
      expect(logged).toHaveBeenCalledTimes(status === 503 ? 0 : 2);
    }
  );
});
