// @vitest-environment node
/**
 * Pasting into the wanted list and taking it out as text, over HTTP (I-56 1.6): the real use cases
 * on the in-memory store. `route-policy.test.ts` pins that the wired routes refuse a guest.
 */
import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_PASTED_LINES } from "@/lib/collection/wanted/pasted-list";
import { inMemoryPrintings } from "@/lib/collection/wanted/testing/in-memory-printings";
import { inMemoryWantedItemStore } from "@/lib/collection/wanted/testing/in-memory-wanted-item-store";
import { makeWantedList } from "@/lib/collection/wanted/wanted-list";
import type { WantedItemStore } from "@/lib/collection/wanted/wanted-item-store";
import { logger } from "@/lib/logger";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  wantedExportHandlers,
  wantedPasteHandlers,
  type WantedTextPorts,
} from "./wanted-text-handlers";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;
const RING = aScryfallCard({ id: id(1), oracle_id: "ring", name: "Sol Ring" });
const BOLT = aScryfallCard({ id: id(2), oracle_id: "bolt", name: "Bolt" });
const UNANSWERED = id(98);
const line = (scryfallId: string) => ({
  scryfallId,
  quantity: 1,
  strictness: "anyPrinting",
  finish: "any",
});

let store: WantedItemStore;
beforeEach(() => {
  store = inMemoryWantedItemStore().store;
});
afterEach(() => {
  vi.restoreAllMocks();
});

function routes(over: Partial<WantedTextPorts> = {}, held = store) {
  const spent: string[] = [];
  const user = {
    id: "ana",
    createdAt: new Date("2026-12-25T09:00:00.000Z"),
    onboardingDone: true,
  };
  const ports: WantedTextPorts = {
    requireAuth: async () => ({ session: { user } }),
    list: makeWantedList({
      store: held,
      printings: inMemoryPrintings([RING, BOLT], [UNANSWERED]),
    }),
    spend: async (userId) => {
      spent.push(userId);
      return { allowed: true };
    },
    ...over,
  };
  const answer = async (response: Response) => ({
    status: response.status,
    body: await response.json(),
    cache: response.headers.get("Cache-Control"),
  });
  return {
    spent,
    paste: async (body: unknown) =>
      answer(
        await wantedPasteHandlers(ports).POST(
          new Request("http://localhost/api/wishlist/paste", {
            method: "POST",
            body: JSON.stringify(body),
          })
        )
      ),
    text: async () => answer(await wantedExportHandlers(ports).GET()),
  };
}
const names = async (userId = "ana") =>
  (await store.all(userId)).map(({ cardName }) => cardName);

describe("the text of the wanted list over HTTP", () => {
  it("weighs a paste, applies it and gives the list as text, for no cache to keep", async () => {
    const { paste, spent, text } = routes();
    const cards = [line(RING.id.toUpperCase()), line(BOLT.id)];

    expect(await paste({ mode: "preview", cards })).toMatchObject({
      status: 200,
      body: { kind: "pasted", added: [/^ring/, /^bolt/].map(matching) },
    });
    expect(await names()).toEqual([]);

    expect((await paste({ mode: "apply", cards })).status).toBe(200);
    expect(await names()).toEqual(["Sol Ring", "Bolt"]);
    expect(await names("bo")).toEqual([]);

    expect(await text()).toEqual({
      status: 200,
      body: { text: "1 Sol Ring\n1 Bolt" },
      cache: "private, no-store",
    });
    expect(spent).toEqual(["ana", "ana", "ana"]);
  });

  it.each([
    {},
    { mode: "apply" },
    { mode: "apply", cards: [] },
    { mode: "write", cards: [line(RING.id)] },
    { cards: [line(RING.id)] },
    { mode: "apply", cards: [line(RING.id)], userId: "bo" },
    { mode: "apply", cards: [line("not-an-id")] },
    ...[
      { quantity: 0 },
      { quantity: 100 },
      { quantity: 1.5 },
      { strictness: "set" },
      { finish: "nonfoil" },
      { cardName: "Black Lotus" },
      { priority: "high" },
    ].map((bad) => ({ mode: "apply", cards: [{ ...line(RING.id), ...bad }] })),
    {
      mode: "apply",
      cards: Array.from({ length: MAX_PASTED_LINES + 1 }, () => line(RING.id)),
    },
  ])(
    "refuses a paste of another shape, and writes nothing (%#)",
    async (body) => {
      expect((await routes().paste(body)).status).toBe(400);
      expect(await names()).toEqual([]);
    }
  );

  it("takes as many lines as the page promises", async () => {
    const cards = Array.from({ length: MAX_PASTED_LINES }, () => line(RING.id));
    expect((await routes().paste({ mode: "apply", cards })).status).toBe(200);
  });

  it.each([
    [404, "gone", id(99)],
    [424, "unknown", UNANSWERED],
  ])("answers %i, %s, and adds none", async (status, reason, scryfallId) => {
    const cards = [line(RING.id), line(scryfallId)];
    expect(await routes().paste({ mode: "apply", cards })).toMatchObject({
      status,
      body: { reason },
    });
    expect(await names()).toEqual([]);
  });

  it("answers 429 over the budget and 401 to a guest, and does nothing", async () => {
    const cards = [line(RING.id)];
    const over = routes({
      spend: async () => ({ allowed: false, retryAfterMs: 2000 }),
    });
    const guest = routes({
      requireAuth: async () => ({
        error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      }),
    });

    expect((await over.paste({ mode: "apply", cards })).status).toBe(429);
    expect((await over.text()).status).toBe(429);
    expect((await guest.paste({ mode: "apply", cards })).status).toBe(401);
    expect((await guest.text()).status).toBe(401);
    expect(guest.spent).toEqual([]);
    expect(await names()).toEqual([]);
  });

  it("says that the list is not open yet while its table is missing", async () => {
    vi.spyOn(logger, "warn").mockReturnValue();
    const fail = async () => {
      throw Object.assign(new Error("database"), { code: "P2021" });
    };
    const { paste, text } = routes(
      {},
      { ...store, all: fail, addAll: fail, heldAmong: fail }
    );
    const notReady = { status: 503, body: { reason: "notReady" } };

    for (const mode of ["preview", "apply"]) {
      expect(await paste({ mode, cards: [line(RING.id)] })).toMatchObject(
        notReady
      );
    }
    expect(await text()).toMatchObject(notReady);
  });
});

function matching(pattern: RegExp) {
  return expect.stringMatching(pattern);
}
