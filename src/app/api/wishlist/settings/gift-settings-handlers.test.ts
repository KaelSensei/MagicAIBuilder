// @vitest-environment node
/**
 * The gift link over HTTP (I-56 slice 3): the real use cases on the in-memory store, behind the
 * route's handlers. The scenarios are numbered in the spec, under "Scenarios (slice 3)".
 */
import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeGiftLink } from "@/lib/collection/wanted/gifts/gift-link";
import {
  inMemoryGiftSettingsStore,
  type InMemoryGiftSettingsStore,
} from "@/lib/collection/wanted/gifts/testing/in-memory-gift-settings-store";
import { logger } from "@/lib/logger";
import {
  giftSettingsHandlers,
  type GiftSettingsPorts,
} from "./gift-settings-handlers";

const SITE = "https://mab.test";
const NOW = new Date("2026-12-29T10:00:00.000Z");
let store: InMemoryGiftSettingsStore;
let minted: number;
beforeEach(() => {
  store = inMemoryGiftSettingsStore();
  minted = 0;
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** The route with one session, over settings that others may share. */
function route({
  userId = "ana",
  ...ports
}: Partial<GiftSettingsPorts> & { readonly userId?: string } = {}) {
  const spent: string[] = [];
  const user = {
    id: userId,
    createdAt: new Date("2026-12-25T09:00:00.000Z"),
    onboardingDone: true,
  };
  const handlers = giftSettingsHandlers({
    requireAuth: async () => ({ session: { user } }),
    giftLink: makeGiftLink({
      settings: store,
      newToken: () => `token-${(minted += 1)}`,
      now: () => NOW,
    }),
    spend: async (subject) => {
      spent.push(subject);
      return { allowed: true };
    },
    ...ports,
  });
  const answer = async (response: Response) => ({
    status: response.status,
    body: await response.json(),
    cache: response.headers.get("Cache-Control"),
  });
  const url = `${SITE}/api/wishlist/settings`;
  return {
    spent,
    get: async () => answer(await handlers.GET(new Request(url))),
    put: async (body: unknown) =>
      answer(
        await handlers.PUT(
          new Request(url, { method: "PUT", body: JSON.stringify(body) })
        )
      ),
  };
}

const linkOf = (token: string) => ({ token, url: `${SITE}/wishlist/${token}` });

describe("the gift link over HTTP", () => {
  it("is off until the player turns it on, and stays the same when they ask again (1)", async () => {
    const { get, put } = route();
    expect(await get()).toEqual({
      status: 200,
      body: { link: null, showPrices: true },
      cache: "private, no-store",
    });

    const on = {
      status: 200,
      body: { link: linkOf("token-1"), showPrices: true },
      cache: "private, no-store",
    };
    expect(await put({ action: "open" })).toEqual(on);
    expect(await put({ action: "open" })).toEqual(on);
    expect(await get()).toEqual(on);
  });

  it("gives the address of the configured site", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://magicaibuilder.app");
    expect((await route().put({ action: "open" })).body.link.url).toBe(
      "https://magicaibuilder.app/wishlist/token-1"
    );
  });

  it("replaces the link once, even when the request is sent twice (2)", async () => {
    const { put } = route();
    await put({ action: "open" });
    const replace = { action: "replace", token: "token-1" };
    const replaced = await put(replace);
    expect(replaced.body.link).toEqual(linkOf("token-2"));
    expect(await put(replace)).toEqual(replaced);
  });

  it("turns the link off, and gives another address the next time (2)", async () => {
    const { put } = route();
    await put({ action: "open" });
    expect((await put({ action: "close" })).body.link).toBeNull();
    expect((await put({ action: "close" })).body.link).toBeNull();
    expect((await put({ action: "open" })).body.link).toEqual(
      linkOf("token-2")
    );
  });

  it("keeps the choice of prices, with the link on or off (5)", async () => {
    const { put } = route();
    expect(
      (await put({ action: "showPrices", showPrices: false })).body
    ).toEqual({ link: null, showPrices: false });
    expect((await put({ action: "open" })).body).toEqual({
      link: linkOf("token-1"),
      showPrices: false,
    });
  });

  it("clears the reservations, and answers as it would without any (slice 4)", async () => {
    const { get, put } = route();
    await put({ action: "open" });
    const settings = await get();
    expect(await put({ action: "clearReservations" })).toEqual(settings);
    expect(await put({ action: "clearReservations" })).toEqual(settings);
    expect(store.lists()).toMatchObject([{ round: 2, resetAt: NOW }]);
  });

  it("is each player's own (7)", async () => {
    await route().put({ action: "open" });
    const ben = route({ userId: "ben" });
    expect((await ben.get()).body.link).toBeNull();
    await ben.put({ action: "replace", token: "token-1" });
    await ben.put({ action: "close" });
    expect((await route().get()).body.link).toEqual(linkOf("token-1"));
  });

  it.each([
    ["no action", {}],
    ["an unknown action", { action: "friends" }],
    ["a token to use", { action: "open", token: "mine" }],
    ["a replacement of nothing", { action: "replace" }],
    ["a token no link has", { action: "replace", token: "a/b" }],
    ["prices without a choice", { action: "showPrices" }],
    ["a list to clear", { action: "clearReservations", userId: "ben" }],
    ["another player", { action: "close", userId: "ben" }],
  ])("refuses %s, and changes nothing", async (_case, body) => {
    const { get, put } = route();
    await put({ action: "open" });
    expect(await put(body)).toMatchObject({ status: 400 });
    expect((await get()).body.link).toEqual(linkOf("token-1"));
  });

  it("refuses a body that is not JSON", async () => {
    const { PUT } = giftSettingsHandlers({
      requireAuth: async () => ({
        session: {
          user: { id: "ana", createdAt: new Date(0), onboardingDone: true },
        },
      }),
      giftLink: makeGiftLink({
        settings: store,
        newToken: () => "token",
        now: () => NOW,
      }),
      spend: async () => ({ allowed: true }),
    });
    const sent = new Request(SITE, { method: "PUT", body: "{" });
    expect((await PUT(sent)).status).toBe(400);
  });

  it("refuses a guest, and one who asks too often (7)", async () => {
    const guest = route({
      requireAuth: async () => ({
        error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      }),
    });
    expect(await guest.get()).toMatchObject({ status: 401 });
    expect(await guest.put({ action: "open" })).toMatchObject({ status: 401 });
    expect(guest.spent).toEqual([]);

    const eager = route({
      spend: async () => ({ allowed: false, retryAfterMs: 1_000 }),
    });
    expect(await eager.get()).toMatchObject({ status: 429 });
    expect(await eager.put({ action: "open" })).toMatchObject({ status: 429 });
    expect((await store.find("ana")).token).toBeNull();

    const counted = route();
    await counted.get();
    await counted.put({ action: "close" });
    expect(counted.spent).toEqual(["ana", "ana"]);
  });

  it("says that it is not open yet before its table exists, and 500 for another failure (8)", async () => {
    const waits: unknown[] = [];
    vi.spyOn(logger, "warn").mockImplementation((...said) => {
      waits.push(said.at(-1));
    });
    vi.spyOn(logger, "error").mockImplementation(() => {});
    const failing = (failure: Error) => {
      const fail = () => Promise.reject(failure);
      return route({ giftLink: { read: fail, change: fail } });
    };
    const missing = failing(
      Object.assign(new Error("no table"), { code: "P2021" })
    );
    const notReady = { status: 503, body: { reason: "notReady" } };
    expect(await missing.get()).toMatchObject(notReady);
    expect(await missing.put({ action: "open" })).toMatchObject(notReady);
    expect(waits).toEqual([
      "GET /api/wishlist/settings",
      "PUT /api/wishlist/settings",
    ]);
    expect(await failing(new Error("down")).get()).toMatchObject({
      status: 500,
    });
  });
});
