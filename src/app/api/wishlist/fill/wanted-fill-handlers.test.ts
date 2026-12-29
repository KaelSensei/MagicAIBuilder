// @vitest-environment node
/**
 * Filling the wanted list from the plan over HTTP (I-56 slice 2): the real use cases on the in-memory
 * list and decks. `route-policy.test.ts` pins that the wired routes refuse a guest.
 */
import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_FILLED_LINES } from "@/lib/collection/wanted/fill/plan-choice";
import {
  inMemoryPlanReader,
  type InMemoryPlanReader,
} from "@/lib/collection/wanted/fill/testing/in-memory-plan-reader";
import { makeWantedFill } from "@/lib/collection/wanted/fill/wanted-fill";
import { inMemoryPrintings } from "@/lib/collection/wanted/testing/in-memory-printings";
import { inMemoryWantedItemStore } from "@/lib/collection/wanted/testing/in-memory-wanted-item-store";
import type { WantedItemStore } from "@/lib/collection/wanted/wanted-item-store";
import { logger } from "@/lib/logger";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  wantedFillHandlers,
  type WantedFillRoutePorts,
} from "./wanted-fill-handlers";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;
const RING = aScryfallCard({ id: id(1), oracle_id: "ring", name: "Sol Ring" });
const UNANSWERED = id(98);
const ANA = "player-1";
const add = { kind: "add", scryfallId: RING.id, quantity: 1 };

let store: WantedItemStore;
let decks: InMemoryPlanReader;
beforeEach(async () => {
  store = inMemoryWantedItemStore().store;
  decks = inMemoryPlanReader();
  await decks.seedPlayer();
  await decks.seedDeck({ ownerId: ANA, name: "Deck", cards: { [RING.id]: 1 } });
});
afterEach(() => {
  vi.restoreAllMocks();
});

function routes(over: Partial<WantedFillRoutePorts> = {}, held = store) {
  const spent: string[] = [];
  const spend = (budget: string) => async (userId: string) => {
    spent.push(`${budget} ${userId}`);
    return { allowed: true } as const;
  };
  const user = {
    id: ANA,
    createdAt: new Date("2026-12-25T09:00:00.000Z"),
    onboardingDone: true,
  };
  const handlers = wantedFillHandlers({
    requireAuth: async () => ({ session: { user } }),
    fill: makeWantedFill({
      store: held,
      printings: inMemoryPrintings([RING], [UNANSWERED]),
      plan: decks.reader,
    }),
    spendRead: spend("read"),
    spendFill: spend("fill"),
    ...over,
  });
  const answer = async (response: Response) => ({
    status: response.status,
    body: await response.json(),
    cache: response.headers.get("Cache-Control"),
  });
  return {
    spent,
    get: async () => answer(await handlers.GET()),
    post: async (body: unknown) =>
      answer(
        await handlers.POST(
          new Request("http://localhost/api/wishlist/fill", {
            method: "POST",
            body: JSON.stringify(body),
          })
        )
      ),
  };
}
const names = async () =>
  (await store.all(ANA)).map(({ cardName }) => cardName);

describe("filling the wanted list over HTTP", () => {
  it("names the decks, previews and applies, for no cache to keep", async () => {
    const { get, post, spent } = routes();

    expect(await get()).toEqual({
      status: 200,
      body: { decks: [{ id: "deck-1", name: "Deck" }] },
      cache: "private, no-store",
    });
    expect(await post({ mode: "preview", deckIds: null })).toMatchObject({
      status: 200,
      body: { kind: "preview", preview: { lines: [{ choice: add }] } },
      cache: "private, no-store",
    });
    expect(await names()).toEqual([]);

    const chosen = [{ ...add, scryfallId: RING.id.toUpperCase() }];
    expect(
      await post({ mode: "apply", deckIds: ["deck-1"], chosen })
    ).toMatchObject({ status: 200, body: { kind: "filled", added: 1 } });
    expect(await names()).toEqual(["Sol Ring"]);
    expect(spent).toEqual([`read ${ANA}`, `fill ${ANA}`, `fill ${ANA}`]);
  });

  it("answers with the new preview, and writes nothing, when the copies are not those of the plan", async () => {
    const chosen = [{ ...add, quantity: 7 }];
    expect(
      await routes().post({ mode: "apply", deckIds: null, chosen })
    ).toMatchObject({
      status: 200,
      body: { kind: "changed", preview: { lines: [{ choice: add }] } },
    });
    expect(await names()).toEqual([]);
  });

  it.each([
    {},
    { mode: "preview" },
    { mode: "write", deckIds: null },
    { mode: "preview", deckIds: [] },
    { mode: "preview", deckIds: [""] },
    { mode: "preview", deckIds: ["x".repeat(101)] },
    { mode: "preview", deckIds: Array.from({ length: 1001 }, () => "a") },
    { mode: "preview", deckIds: null, chosen: [add] },
    { mode: "apply", deckIds: null },
    { mode: "apply", deckIds: null, chosen: [] },
    { mode: "apply", deckIds: null, chosen: [add], userId: "bo" },
    ...[
      { ...add, quantity: 0 },
      { ...add, quantity: 100 },
      { ...add, scryfallId: "not-an-id" },
      { ...add, cardName: "Black Lotus" },
      { kind: "recount", id: "item 1", quantity: 1 },
      { kind: "recount", id: "item-1" },
      { kind: "remove" },
      { kind: "remove", id: "item-1", quantity: 1 },
      { kind: "rename", id: "item-1" },
    ].map((bad) => ({ mode: "apply", deckIds: null, chosen: [bad] })),
    {
      mode: "apply",
      deckIds: null,
      chosen: Array.from({ length: MAX_FILLED_LINES + 1 }, () => add),
    },
  ])(
    "refuses a request of another shape, and writes nothing (%#)",
    async (body) => {
      expect((await routes().post(body)).status).toBe(400);
      expect(await names()).toEqual([]);
    }
  );

  it("takes as many lines as the page promises, and a line sent twice once", async () => {
    const chosen = Array.from({ length: MAX_FILLED_LINES }, () => add);
    expect(
      await routes().post({ mode: "apply", deckIds: null, chosen })
    ).toMatchObject({ status: 200, body: { added: 1 } });
    expect(await names()).toEqual(["Sol Ring"]);
  });

  it("answers 404 for a deck that is not the player's, and 424 while Scryfall is silent", async () => {
    const { post } = routes();
    const theirs = await decks.seedDeck({
      ownerId: "player-2",
      name: "Theirs",
      cards: {},
    });
    for (const deckId of [theirs, "never-was"]) {
      expect(await post({ mode: "preview", deckIds: [deckId] })).toEqual({
        status: 404,
        body: { error: "No such item", reason: "notFound" },
        cache: null,
      });
    }
    decks.changeDeck("deck-1", { cards: { [UNANSWERED]: 1 } });
    expect(await post({ mode: "preview", deckIds: null })).toMatchObject({
      status: 424,
      body: { reason: "unknown" },
    });
  });

  it("answers 429 over a budget and 401 to a guest, and does nothing", async () => {
    const spent = async () => ({ allowed: false, retryAfterMs: 2000 }) as const;
    const over = routes({ spendRead: spent, spendFill: spent });
    const guest = routes({
      requireAuth: async () => ({
        error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      }),
    });
    const request = { mode: "apply", deckIds: null, chosen: [add] };

    expect((await over.get()).status).toBe(429);
    expect((await over.post(request)).status).toBe(429);
    expect((await guest.get()).status).toBe(401);
    expect((await guest.post(request)).status).toBe(401);
    expect(guest.spent).toEqual([]);
    expect(await names()).toEqual([]);
  });

  it.each(["P2021", "P2022"])(
    "says that the list is not open yet while its migration waits (%s)",
    async (code) => {
      vi.spyOn(logger, "warn").mockReturnValue();
      const held = async () => {
        throw Object.assign(new Error("database"), { code });
      };
      const { post } = routes({}, { ...store, held });
      expect(await post({ mode: "preview", deckIds: null })).toMatchObject({
        status: 503,
        body: { reason: "notReady" },
      });
    }
  );
});
