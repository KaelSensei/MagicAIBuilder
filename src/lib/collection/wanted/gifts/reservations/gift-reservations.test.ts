/**
 * What a giver does on a gift page (I-56 slice 4), over reservations in memory.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { giftRef } from "@/lib/collection/wanted/gifts/gift-ref";
import type { Giver } from "./reservation";
import {
  aSharedList,
  OWNER,
  TOKEN,
  type SharedListWorld,
} from "./testing/reservation-world";

const BEN: Giver = { accountId: null, keyHash: "hash-of-ben" };
const CLEO: Giver = { accountId: "cleo", keyHash: null };
const ANA: Giver = { accountId: OWNER, keyHash: null };
const IN_30_DAYS = "2027-01-28T10:00:00.000Z";

let world: SharedListWorld;
beforeEach(async () => {
  world = await aSharedList();
});

const reserve = (giver: Giver, copies = 1, gift = world.ring, token = TOKEN) =>
  world.reservations.reserve(token, giver, { gift, copies });
async function reserved(giver: Giver, copies = 1, gift = world.ring) {
  const outcome = await reserve(giver, copies, gift);
  if (outcome.kind !== "reserved") throw new Error(outcome.kind);
  return outcome.reservation;
}
const marks = async (giver: Giver, token = TOKEN) => {
  const seen = await world.reservations.marks(token, giver);
  if (seen.kind !== "marks") throw new Error(seen.kind);
  return seen;
};

describe("reserving a card", () => {
  it("keeps the copies for 30 days, and shows the others what is left", async () => {
    const mine = await reserved(BEN);
    expect(mine).toEqual({
      id: mine.id,
      copies: 1,
      standing: "active",
      until: IN_30_DAYS,
    });
    expect(await marks(BEN)).toEqual({
      kind: "marks",
      resetAt: null,
      marks: [{ gift: world.ring, open: 1, yours: mine }],
    });
    expect((await marks(CLEO)).marks).toEqual([
      { gift: world.ring, open: 1, yours: null },
    ]);
  });

  it("marks nothing while nobody reserved", async () => {
    await world.add("Cultivate");
    expect((await marks(BEN)).marks).toEqual([]);
  });

  it("never takes more copies than are open, and says how many are", async () => {
    await reserved(BEN);
    expect(await reserve(CLEO, 2)).toEqual({ kind: "taken", open: 1 });
    await reserved(CLEO);
    expect(await reserve({ accountId: "dan", keyHash: null })).toEqual({
      kind: "taken",
      open: 0,
    });
  });

  it("gives the last copy to one of two who ask at once, and tells the other", async () => {
    const outcomes = await Promise.all([reserve(BEN, 2), reserve(CLEO, 2)]);
    expect(outcomes.map(({ kind }) => kind).toSorted()).toEqual([
      "reserved",
      "taken",
    ]);
  });

  it("gives back the one the giver already has when asked again", async () => {
    const first = await reserved(BEN);
    expect(await reserve(BEN, 2)).toEqual({
      kind: "reserved",
      reservation: first,
      keptBy: "browser",
    });
    // Signed in since, on the same browser: it is still the browser's.
    expect(await reserve({ ...CLEO, keyHash: BEN.keyHash })).toMatchObject({
      reservation: first,
      keptBy: "browser",
    });
    expect(await reserve(CLEO)).toMatchObject({ keptBy: "account" });
    expect((await marks(CLEO)).marks).toMatchObject([{ open: 0 }]);
  });

  it("opens the copies again after 30 days, but not those bought", async () => {
    const his = await reserved(BEN);
    const hers = await reserved(CLEO);
    await world.reservations.change(hers.id, CLEO, "bought");
    world.wait(30);
    expect((await marks(BEN)).marks).toEqual([
      { gift: world.ring, open: 1, yours: null },
    ]);
    const anew = await reserved(BEN);
    expect(anew.id).not.toBe(his.id);
  });

  it("does not say whether a copy is bought or only reserved by somebody else", async () => {
    const his = await reserved(BEN);
    const before = await marks(CLEO);
    await world.reservations.change(his.id, BEN, "bought");
    expect(await marks(CLEO)).toEqual(before);
  });

  it("refuses the eleventh active one on a list, those bought and lapsed left out", async () => {
    const gifts: string[] = [];
    for (let nth = 1; nth <= 12; nth += 1) {
      gifts.push(giftRef(TOKEN, await world.add(`Card ${nth}`)));
    }
    const made = [];
    for (const gift of gifts.slice(0, 10)) {
      made.push(await reserved(BEN, 1, gift));
    }
    expect(await reserve(BEN, 1, gifts[10])).toEqual({ kind: "limit" });
    // Another giver is not concerned, and what Ben has already is still his.
    await reserved(CLEO, 1, gifts[10]);
    expect(await reserve(BEN, 1, gifts[0])).toMatchObject({ kind: "reserved" });

    await world.reservations.change(made[0].id, BEN, "bought");
    await reserved(BEN, 1, gifts[11]);
    expect(await reserve(BEN)).toEqual({ kind: "limit" });
    world.wait(30);
    await reserved(BEN);
  });

  it("refuses a card that left the page, and a reference of another page", async () => {
    await world.items.remove(OWNER, world.ringId);
    expect(await reserve(BEN)).toEqual({ kind: "gone" });
    expect(await reserve(BEN, 1, "no-such-card")).toEqual({ kind: "gone" });
  });

  it("opens nothing on a link that is off, replaced, or never was one", async () => {
    expect(await reserve(BEN, 1, world.ring, "../etc")).toEqual({
      kind: "closed",
    });
    await world.link.change(OWNER, { action: "replace", token: TOKEN });
    expect(await reserve(BEN)).toEqual({ kind: "closed" });
    expect(await world.reservations.marks(TOKEN, BEN)).toEqual({
      kind: "closed",
    });
  });
});

describe("the owner, signed in", () => {
  it("is told nothing, reserved or not", async () => {
    const empty = [
      await world.reservations.marks(TOKEN, ANA),
      await reserve(ANA),
      await world.reservations.held(ANA),
    ];
    const his = await reserved(BEN, 2);
    const inHisBrowser = { ...ANA, keyHash: BEN.keyHash };
    expect([
      await world.reservations.marks(TOKEN, inHisBrowser),
      await reserve(inHisBrowser),
      await world.reservations.held(inHisBrowser),
    ]).toEqual(empty);
    expect(empty).toEqual([{ kind: "own" }, { kind: "own" }, []]);
    expect(
      await world.reservations.change(his.id, inHisBrowser, "release")
    ).toEqual({ kind: "notFound" });
  });
});

describe("changing a reservation", () => {
  it("buys it, for good", async () => {
    const { id } = await reserved(BEN);
    expect(await world.reservations.change(id, BEN, "bought")).toEqual({
      kind: "changed",
      reservation: { id, copies: 1, standing: "bought", until: null },
    });
    world.wait(100);
    expect(await world.reservations.change(id, BEN, "bought")).toMatchObject({
      kind: "changed",
    });
  });

  it("keeps it for 30 days from the day it is renewed", async () => {
    const { id } = await reserved(BEN);
    world.wait(10);
    expect(await world.reservations.change(id, BEN, "renew")).toMatchObject({
      reservation: { until: "2027-02-07T10:00:00.000Z" },
    });
    world.wait(29);
    expect((await marks(BEN)).marks).toMatchObject([{ yours: { id } }]);
  });

  it("gives the copies back when released", async () => {
    const { id } = await reserved(BEN, 2);
    expect(await world.reservations.change(id, BEN, "release")).toMatchObject({
      reservation: { standing: "released", until: null },
    });
    expect((await marks(CLEO)).marks).toEqual([]);
    expect(await world.reservations.held(BEN)).toEqual([]);
  });

  it("refuses to bring back one that lapsed, and says so", async () => {
    const { id } = await reserved(BEN);
    world.wait(30);
    expect(await world.reservations.change(id, BEN, "renew")).toEqual({
      kind: "over",
      standing: "lapsed",
    });
    expect((await marks(BEN)).marks).toEqual([]);
  });

  it("is refused to anybody else, as an unknown one is", async () => {
    const { id } = await reserved(BEN);
    expect(await world.reservations.change(id, CLEO, "bought")).toEqual({
      kind: "notFound",
    });
    expect(await world.reservations.change("none", BEN, "bought")).toEqual({
      kind: "notFound",
    });
  });
});

describe("a giver's own reservations", () => {
  const theOnly = async (giver: Giver) => {
    const lists = await world.reservations.held(giver);
    expect(lists).toHaveLength(1);
    return lists[0];
  };

  it("are given by list, with the page while its link is the same", async () => {
    const mine = await reserved(BEN);
    expect(await world.reservations.held(BEN)).toEqual([
      {
        link: { state: "same", path: `/wishlist/${TOKEN}` },
        resetAt: null,
        reservations: [
          { ...mine, card: "Sol Ring", since: "2026-12-29T10:00:00.000Z" },
        ],
      },
    ]);
  });

  it("say that the link was replaced without giving the new one", async () => {
    await reserved(BEN);
    await world.link.change(OWNER, { action: "replace", token: TOKEN });
    const list = await theOnly(BEN);
    expect(list.link).toEqual({ state: "replaced" });
    expect(list.reservations).toMatchObject([{ standing: "active" }]);
    expect(JSON.stringify(list)).not.toContain("gift-token");

    await world.link.change(OWNER, { action: "close" });
    expect((await theOnly(BEN)).link).toEqual({ state: "off" });
  });

  it("say that the list was cleared, and when", async () => {
    await reserved(BEN);
    world.wait(1);
    await world.link.change(OWNER, { action: "clearReservations" });
    expect(await theOnly(BEN)).toMatchObject({
      resetAt: "2026-12-30T10:00:00.000Z",
      reservations: [{ standing: "reset", until: null }],
    });
    expect(await marks(BEN)).toEqual({
      kind: "marks",
      resetAt: "2026-12-30T10:00:00.000Z",
      marks: [],
    });
    await reserved(CLEO, 2);
  });

  it("say that a card left the list, and that days are over", async () => {
    await reserved(BEN);
    world.wait(30);
    expect((await theOnly(BEN)).reservations).toMatchObject([
      { standing: "lapsed", until: null },
    ]);
    await world.items.remove(OWNER, world.ringId);
    expect((await theOnly(BEN)).reservations).toMatchObject([
      { standing: "void", card: "Sol Ring" },
    ]);
  });

  it("follow a giver who signs in on the browser they reserved from", async () => {
    await reserved(BEN);
    const both = { accountId: "ben", keyHash: BEN.keyHash };
    const cultivate = giftRef(TOKEN, await world.add("Cultivate"));
    await reserved(both, 1, cultivate);
    expect((await theOnly(both)).reservations).toHaveLength(2);
    // The one made signed in is the account's, and leaves with it.
    expect((await theOnly(BEN)).reservations).toHaveLength(1);
    expect(
      (await theOnly({ ...both, keyHash: null })).reservations
    ).toHaveLength(1);
  });
});
