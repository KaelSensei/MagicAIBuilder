/**
 * What the holder of a gift link sees (I-56 slice 3): the real use case on lists in memory. The
 * scenarios are numbered in the spec, under "Scenarios (slice 3)".
 */
import { beforeEach, describe, expect, it } from "vitest";
import { inMemoryPrintings } from "@/lib/collection/wanted/testing/in-memory-printings";
import { inMemoryWantedItemStore } from "@/lib/collection/wanted/testing/in-memory-wanted-item-store";
import { aWish } from "@/lib/collection/wanted/testing/wanted-item-store-contract";
import type {
  NewWantedItem,
  WantedItemStore,
} from "@/lib/collection/wanted/wanted-item-store";
import type { WantedPrintings } from "@/lib/collection/wanted/wanted-printings";
import { aScryfallCard } from "@/test/builders/scryfall";
import { GIFTS_PER_PAGE, makeGiftPage } from "./gift-page";
import { giftRef } from "./gift-ref";
import type { GiftSettingsStore } from "./gift-settings-store";
import { inMemoryGiftItems } from "./testing/in-memory-gift-items";
import { inMemoryGiftSettingsStore } from "./testing/in-memory-gift-settings-store";

const TOKEN = "live-gift-link";
const RING = aScryfallCard({
  id: "ring-cmm",
  oracle_id: "ring",
  name: "Sol Ring",
  set: "cmm",
  set_name: "Commander Masters",
  collector_number: "396",
  image_uris: { normal: "https://cards.scryfall.io/normal/ring.jpg" },
  prices: { usd: "1.50", usd_foil: "3.00", usd_etched: null },
});

let store: WantedItemStore;
let settings: GiftSettingsStore;
beforeEach(async () => {
  store = inMemoryWantedItemStore().store;
  settings = inMemoryGiftSettingsStore();
  await settings.open("ana", TOKEN);
});

/** The page over Ana's list, whose cards are all this Sol Ring unless told otherwise. */
const gifts = (printings: WantedPrintings = inMemoryPrintings([RING])) =>
  makeGiftPage({ settings, items: inMemoryGiftItems(store), printings });

const aRing = (overrides: Partial<NewWantedItem> = {}): NewWantedItem =>
  aWish("Sol Ring", {
    oracleId: "ring",
    scryfallId: RING.id,
    setCode: "cmm",
    collectorNumber: "396",
    ...overrides,
  });

/** One wish for each name: same picture, told apart by their Oracle id. */
const named = (name: string, overrides: Partial<NewWantedItem> = {}) =>
  aRing({ oracleId: name, cardName: name, ...overrides });

describe("the gift page", () => {
  it("shows a card open to gifts with what a buyer needs, and nothing else of the row (3)", async () => {
    await store.addAll("ana", [
      aRing({
        source: "plan",
        strictness: "exact",
        finish: "foil",
        language: "en",
        minCondition: "NM",
        priority: "high",
        quantity: 2,
      }),
    ]);

    const [{ id }] = await store.all("ana");
    expect(giftRef(TOKEN, id)).not.toContain(id);

    // Compared whole, on purpose: a field added to the page or to a gift fails here until somebody
    // decides that a stranger may read it. None may say whose list it is (requirement 3.4).
    expect(await gifts()(TOKEN, 1)).toStrictEqual({
      gifts: [
        {
          // Its own word on this page (slice 4), never the item's id.
          ref: giftRef(TOKEN, id),
          cardName: "Sol Ring",
          version: "exact",
          setName: "Commander Masters",
          collectorNumber: "396",
          finish: "foil",
          language: "en",
          minCondition: "NM",
          priority: "high",
          copies: 2,
          imageUri: expect.stringContaining("https://cards.scryfall.io/"),
          price: {
            finish: "foil",
            usd: 3,
            readAt: "2026-12-27T08:00:00.000Z",
          },
        },
      ],
      total: 1,
      page: 1,
      pageCount: 1,
      showPrices: true,
    });
  });

  const namesOn = async (page: number) => {
    const shown = await gifts()(TOKEN, page);
    return shown?.gifts.map(({ cardName }) => cardName);
  };

  it("goes by how much each card is wanted, then by the owner's order, and leaves out the rest (4)", async () => {
    await store.addAll("ana", [
      named("Nice first", { priority: "low" }),
      named("Wanted first"),
      named("Kept to herself", { priority: "high", forGifts: false }),
      named("Most first", { priority: "high" }),
      named("Wanted second", { forTrade: true }),
      named("Most second", { priority: "high" }),
    ]);
    await store.addAll("ben", [named("His")]);

    expect(await namesOn(1)).toEqual([
      "Most first",
      "Most second",
      "Wanted first",
      "Wanted second",
      "Nice first",
    ]);
  });

  it("gives a long list a part at a time, in the same order across the parts (4)", async () => {
    const cards = (
      letter: string,
      count: number,
      priority: "high" | "normal" | "low"
    ) =>
      Array.from({ length: count }, (_, nth) =>
        named(`${letter}${nth + 1}`, { priority })
      );
    await store.addAll("ana", [
      ...cards("L", 3, "low"),
      ...cards("N", GIFTS_PER_PAGE, "normal"),
      ...cards("H", GIFTS_PER_PAGE - 1, "high"),
    ]);

    const first = await namesOn(1);
    expect(first).toHaveLength(GIFTS_PER_PAGE);
    expect(first?.slice(-2)).toEqual(["H49", "N1"]);
    const second = await namesOn(2);
    expect(second).toHaveLength(GIFTS_PER_PAGE);
    expect([second?.at(0), second?.at(-2), second?.at(-1)]).toEqual([
      "N2",
      "N50",
      "L1",
    ]);
    expect(await namesOn(3)).toEqual(["L2", "L3"]);
    expect(await gifts()(TOKEN, 3)).toMatchObject({
      total: 102,
      page: 3,
      pageCount: 3,
    });
  });

  it("gives no more than a part of one priority that fills several (4)", async () => {
    await store.addAll(
      "ana",
      Array.from({ length: 2 * GIFTS_PER_PAGE + 20 }, (_, nth) =>
        named(`N${nth + 1}`)
      )
    );
    const second = await namesOn(2);
    expect(second).toHaveLength(GIFTS_PER_PAGE);
    expect([second?.at(0), second?.at(-1)]).toEqual(["N51", "N100"]);
  });

  it("answers the last part for one past the end: the list may have got shorter (4)", async () => {
    await store.addAll("ana", [named("Only")]);
    expect(await gifts()(TOKEN, 7)).toMatchObject({
      gifts: [{ cardName: "Only" }],
      page: 1,
      pageCount: 1,
    });
  });

  it("opens on nothing when no card is open to gifts (4)", async () => {
    await store.addAll("ana", [named("Kept to herself", { forGifts: false })]);
    expect(await gifts()(TOKEN, 1)).toEqual({
      gifts: [],
      total: 0,
      page: 1,
      pageCount: 1,
      showPrices: true,
    });
  });

  it("gives no price at all when the owner chose so, not even one to hide (5)", async () => {
    await store.addAll("ana", [aRing()]);
    await settings.setShowPrices("ana", false);
    expect(await gifts()(TOKEN, 1)).toMatchObject({
      gifts: [{ cardName: "Sol Ring", price: null }],
      showPrices: false,
    });
  });

  it("knows no price rather than a zero or another finish's (AC-56-111) (5)", async () => {
    await store.addAll("ana", [aRing({ finish: "etched" }), aRing()]);
    expect(await gifts()(TOKEN, 1)).toMatchObject({
      gifts: [
        { finish: "etched", price: null },
        { finish: "any", price: { finish: "nonfoil", usd: 1.5 } },
      ],
    });
  });

  it("still names the card and its set when Scryfall does not describe it (6)", async () => {
    await store.addAll("ana", [aRing()]);
    const unanswered = inMemoryPrintings([], [RING.id]);
    expect(await gifts(unanswered)(TOKEN, 1)).toMatchObject({
      gifts: [
        {
          cardName: "Sol Ring",
          setName: "CMM",
          collectorNumber: "396",
          imageUri: null,
          price: null,
        },
      ],
    });
  });

  it("opens for the token of the moment alone (2)", async () => {
    await store.addAll("ana", [aRing()]);
    await settings.open("ben", "bens-link");

    expect(await gifts()("unknown", 1)).toBeNull();
    expect(await gifts()("bens-link", 1)).toMatchObject({ total: 0 });

    await settings.replace("ana", { current: TOKEN, next: "new-link" });
    expect(await gifts()(TOKEN, 1)).toBeNull();
    expect(await gifts()("new-link", 1)).toMatchObject({ total: 1 });

    await settings.close("ana");
    expect(await gifts()("new-link", 1)).toBeNull();
  });

  it.each(["", "a/b", "a b", "é", "x".repeat(65)])(
    "asks nothing of the database for %j, which no link holds (2)",
    async (malformed) => {
      const read = makeGiftPage({
        settings: {
          behind: () => Promise.reject(new Error("asked the database")),
        },
        items: inMemoryGiftItems(store),
        printings: inMemoryPrintings([]),
      });
      expect(await read(malformed, 1)).toBeNull();
    }
  );
});
