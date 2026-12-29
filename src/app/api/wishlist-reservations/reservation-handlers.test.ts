// @vitest-environment node
/**
 * Gift reservations over HTTP (I-56 slice 4): the real use cases on the in-memory stores, behind the
 * routes' handlers. The scenarios are numbered in the spec, under "Scenarios (slice 4)".
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { giftRef } from "@/lib/collection/wanted/gifts/gift-ref";
import { newGiftKey } from "@/lib/collection/wanted/gifts/reservations/gift-key";
import {
  aSharedList,
  OWNER,
  TOKEN,
  type SharedListWorld,
} from "@/lib/collection/wanted/gifts/reservations/testing/reservation-world";
import { logger } from "@/lib/logger";
import {
  aBrowserOn,
  ADDRESS,
  signedIn,
  type BrowserOptions,
} from "./testing/reservation-browser";

const NO_STORE = "private, no-store";

let world: SharedListWorld;
beforeEach(async () => {
  world = await aSharedList();
});
afterEach(() => {
  vi.restoreAllMocks();
});
const browser = (options: BrowserOptions = {}) => aBrowserOn(world, options);
const ring = (copies = 1) => ({ gift: world.ring, copies });

describe("gift reservations over HTTP", () => {
  it("lets somebody without an account reserve, see it and give it up", async () => {
    const ben = browser({ key: newGiftKey() });

    const made = await ben.reserve(ring());
    expect(made).toEqual({
      status: 200,
      headers: expect.objectContaining({ "cache-control": NO_STORE }),
      body: {
        reservation: {
          id: expect.any(String),
          copies: 1,
          standing: "active",
          until: "2027-01-28T10:00:00.000Z",
        },
        keptBy: "browser",
      },
    });
    const { reservation } = made.body;
    expect(await ben.marks()).toEqual({
      status: 200,
      headers: expect.objectContaining({ "cache-control": NO_STORE }),
      body: {
        resetAt: null,
        marks: [{ gift: world.ring, open: 1, yours: reservation }],
      },
    });
    expect((await ben.held()).body.lists).toMatchObject([
      { link: { state: "same" }, reservations: [reservation] },
    ]);
    expect(
      await ben.change(reservation.id, { change: "release" })
    ).toMatchObject({
      status: 200,
      body: { reservation: { standing: "released" } },
    });
    expect((await ben.held()).body).toEqual({ lists: [] });
  });

  it("keeps of the key only what cannot give it back, and no trace of the giver", async () => {
    const key = newGiftKey();
    await browser({ key }).reserve(ring());
    const board = await world.store.read(TOKEN);
    expect(board?.made).toMatchObject([
      { reserverId: null, keyHash: expect.stringMatching(/^[0-9a-f]{64}$/) },
    ]);
    const stored = JSON.stringify(board);
    expect(stored).not.toContain(key);
    expect(stored).not.toContain(ADDRESS);
  });

  it("shows the others that copies are gone, and nothing of who has them", async () => {
    const key = newGiftKey();
    const mine = await browser({ key }).reserve(ring());
    const { body } = await browser({ session: signedIn("cleo") }).marks();
    expect(body.marks).toEqual([{ gift: world.ring, open: 1, yours: null }]);
    expect(JSON.stringify(body)).not.toContain(mine.body.reservation.id);
  });

  it("ties a signed-in giver's reservations to their account, without a key", async () => {
    await browser({ session: signedIn("cleo") }).reserve(ring());
    const elsewhere = browser({ session: signedIn("cleo") });
    expect((await elsewhere.held()).body.lists).toHaveLength(1);
    expect((await browser().held()).body).toEqual({ lists: [] });
  });

  it("says why a reservation is refused", async () => {
    const ben = browser({ key: newGiftKey() });
    expect(await ben.reserve(ring(3))).toMatchObject({
      status: 409,
      body: { reason: "taken", open: 2 },
    });
    expect(await ben.reserve({ gift: "other", copies: 1 })).toMatchObject({
      status: 404,
      body: { reason: "gone" },
    });
    expect(await ben.reserve(ring(), "unknown")).toMatchObject({
      status: 404,
      body: { reason: "closed" },
    });
    expect(await ben.marks("unknown")).toMatchObject({
      status: 404,
      body: { reason: "closed" },
      headers: expect.objectContaining({ "cache-control": NO_STORE }),
    });
    for (let nth = 0; nth < 10; nth += 1) await world.add(`Card ${nth}`);
    const board = await world.store.read(TOKEN);
    const refs = (board?.gifts ?? []).map(({ id }) => giftRef(TOKEN, id));
    const answers = [];
    for (const gift of refs)
      answers.push(await ben.reserve({ gift, copies: 1 }));
    expect(answers.at(-1)).toMatchObject({
      status: 409,
      body: { reason: "limit" },
    });
  });

  it("says why a reservation cannot be changed any more", async () => {
    const ben = browser({ key: newGiftKey() });
    const { id } = (await ben.reserve(ring())).body.reservation;
    world.wait(30);
    expect(await ben.change(id, { change: "renew" })).toMatchObject({
      status: 409,
      body: { reason: "over", standing: "lapsed" },
    });
    const other = browser({ key: newGiftKey() });
    const theirs = await other.change(id, { change: "release" });
    expect(theirs).toMatchObject({ status: 404, body: { reason: "notFound" } });
    expect(await other.change("none", { change: "release" })).toEqual(theirs);
  });

  it("refuses a request of another shape, and a guest without a key", async () => {
    const ben = browser({ key: newGiftKey() });
    for (const body of [
      null,
      {},
      ring(0),
      ring(100),
      ring(1.5),
      { ...ring(), name: "Ben" },
      { gift: "x".repeat(65), copies: 1 },
    ]) {
      expect(await ben.reserve(body)).toMatchObject({ status: 400 });
    }
    expect(await ben.change("any", { change: "steal" })).toMatchObject({
      status: 400,
    });
    expect(await browser().reserve(ring())).toMatchObject({ status: 400 });
    expect(await browser({ key: "short" }).reserve(ring())).toMatchObject({
      status: 400,
    });
    expect((await world.store.read(TOKEN))?.made).toEqual([]);
  });

  it("counts a guest by address and a player by account, and stops at the budget", async () => {
    const guest = browser({ key: newGiftKey() });
    await guest.marks();
    await guest.held();
    await guest.reserve(ring());
    await guest.change("none", { change: "renew" });
    expect(guest.spent).toEqual([
      `read ${ADDRESS}`,
      `own ${ADDRESS}`,
      `reserve ${ADDRESS}`,
      `own ${ADDRESS}`,
    ]);
    const cleo = browser({ session: signedIn("cleo") });
    await cleo.marks();
    expect(cleo.spent).toEqual(["read cleo"]);

    const spent = browser({
      key: newGiftKey(),
      spend: async () => ({ allowed: false, retryAfterMs: 2000 }),
    });
    for (const answer of [
      await spent.marks(),
      await spent.held(),
      await spent.reserve(ring()),
      await spent.change("none", { change: "renew" }),
    ]) {
      expect(answer.status).toBe(429);
    }
  });

  it("tells the signed-in owner the same with and without reservations", async () => {
    const owner = browser({ session: signedIn(OWNER) });
    const answers = async () => [
      await owner.marks(),
      await owner.reserve(ring()),
      await owner.held(),
    ];
    const before = await answers();
    expect(before[0]).toEqual({
      status: 403,
      headers: expect.objectContaining({ "cache-control": NO_STORE }),
      body: { error: expect.any(String), reason: "own" },
    });
    await browser({ key: newGiftKey() }).reserve(ring(2));
    expect(await answers()).toEqual(before);
  });

  it("knows the owner who must change a leaked password, and not one whose session ended", async () => {
    const due = browser({
      session: signedIn(OWNER, "password-change-due"),
    });
    expect((await due.marks()).status).toBe(403);
    expect((await browser({ session: { kind: "ended" } }).marks()).status).toBe(
      200
    );
  });

  it("tells nothing when it cannot know who asks", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const unknown = browser({
      session: { kind: "unknown", cause: new Error("down") },
      key: newGiftKey(),
    });
    expect((await unknown.marks()).status).toBe(500);
    expect((await unknown.reserve(ring())).status).toBe(500);
  });

  it("says that reservations are not open yet before the migration, and logs no token", async () => {
    const warned = vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    const missing = Object.assign(new Error("no table"), { code: "P2021" });
    const { reservations } = world;
    const ben = browser({
      key: newGiftKey(),
      reservations: {
        ...reservations,
        marks: () => Promise.reject(missing),
      },
    });
    expect(await ben.marks()).toMatchObject({
      status: 503,
      body: { reason: "notReady" },
    });
    expect(JSON.stringify(warned.mock.calls)).not.toContain(TOKEN);
  });
});
