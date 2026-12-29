/**
 * The wanted list as its owner uses it (I-56 slice 1), through the use cases, on the in-memory store
 * and a stand-in for the card catalogue.
 */
import { describe, expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import { inMemoryPrintings, PRICED_AT } from "./testing/in-memory-printings";
import { inMemoryWantedItemStore } from "./testing/in-memory-wanted-item-store";
import { WANTED_DEFAULTS, type WantedFields } from "./wanted-item";
import { makeWantedList, WANTED_PAGE_SIZE } from "./wanted-list";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;

const RING = aScryfallCard({
  id: id(1),
  oracle_id: "oracle-ring",
  name: "Sol Ring",
  set: "cmm",
  set_name: "Commander Masters",
  collector_number: "396",
  finishes: ["nonfoil", "foil"],
  prices: { usd: "1.50", usd_foil: "4.00" },
  image_uris: { grid: "https://cards.scryfall.io/grid/front/ring.webp" },
});
const OLD_RING = {
  ...RING,
  id: id(2),
  set: "lea",
  set_name: "Limited Edition Alpha",
  collector_number: "270",
};
/** The same printing as RING, in French: Scryfall gives it an id of its own. */
const FRENCH_RING = { ...RING, id: id(3), lang: "fr" };
const DELVER = aScryfallCard({
  id: id(4),
  oracle_id: "oracle-delver",
  name: "Delver of Secrets // Insectile Aberration",
  set: "mid",
  collector_number: "47",
  prices: { usd: null },
  card_faces: [
    {
      name: "Delver of Secrets",
      image_uris: { grid: "https://cards.scryfall.io/grid/front/delver.webp" },
    },
    { name: "Insectile Aberration" },
  ],
});
const UNKNOWN = id(98);
const GONE = id(99);

function aWantedList(cards = [RING, OLD_RING, FRENCH_RING, DELVER]) {
  const { store } = inMemoryWantedItemStore();
  const printings = inMemoryPrintings(cards, [UNKNOWN]);
  const list = makeWantedList({ store, printings });
  return {
    list,
    store,
    want: (scryfallId: string, fields: Partial<WantedFields> = {}) =>
      list.add("ana", { ...WANTED_DEFAULTS, ...fields, scryfallId }),
    items: async (userId = "ana") =>
      (await list.read(userId, null)).rows.map(({ item }) => item),
  };
}

/** Adds a card that must be added, and gives its item. */
async function wanted(
  answer: ReturnType<ReturnType<typeof aWantedList>["want"]>
) {
  const outcome = await answer;
  if (outcome.kind !== "added") throw new Error(`Not added: ${outcome.kind}`);
  return outcome.row.item;
}

describe("adding a card by hand", () => {
  it("keeps one copy in any printing, open to gifts and not to trades", async () => {
    const { want, items } = aWantedList();

    await want(RING.id);

    expect(await items()).toEqual([
      expect.objectContaining({
        cardName: "Sol Ring",
        scryfallId: RING.id,
        setCode: "cmm",
        collectorNumber: "396",
        quantity: 1,
        strictness: "anyPrinting",
        finish: "any",
        language: "any",
        minCondition: "any",
        priority: "normal",
        forGifts: true,
        forTrade: false,
      }),
    ]);
  });

  it("puts the newest card first, on its owner's list alone", async () => {
    const { want, items } = aWantedList();
    await want(RING.id);
    await want(DELVER.id);

    expect((await items()).map(({ cardName }) => cardName)).toEqual([
      "Delver of Secrets // Insectile Aberration",
      "Sol Ring",
    ]);
    expect(await items("bo")).toEqual([]);
  });

  it("changes nothing when the same wish is made again, and gives the item that holds it", async () => {
    const { want, items } = aWantedList();
    const first = await wanted(want(RING.id, { quantity: 2 }));

    // Another picture of a card wanted in any printing is the same wish.
    const again = await want(OLD_RING.id, { quantity: 3, priority: "high" });

    expect(again).toMatchObject({ kind: "listed", item: first });
    expect(await items()).toEqual([first]);
  });

  it.each([
    ["a stricter printing", { strictness: "exact" }],
    ["its set", { strictness: "set" }],
    ["a finish", { finish: "foil" }],
    ["a language", { language: "fr" }],
    ["a minimum condition", { minCondition: "NM" }],
  ] satisfies [string, Partial<WantedFields>][])(
    "keeps the same card a second time when the wish differs by %s",
    async (_, fields) => {
      const { want, items } = aWantedList();
      await want(RING.id);

      expect((await want(RING.id, fields)).kind).toBe("added");
      expect(await items()).toHaveLength(2);
    }
  );

  it.each(["set", "exact"] as const)(
    "tells two sets of a card apart when it wants the %s one, whatever the language of the printing chosen",
    async (strictness) => {
      const { want } = aWantedList();
      await want(RING.id, { strictness });

      expect((await want(OLD_RING.id, { strictness })).kind).toBe("added");
      expect((await want(FRENCH_RING.id, { strictness })).kind).toBe("listed");
    }
  );

  it("tells two numbers of one set apart when it wants the exact printing, not when it wants the set", async () => {
    const borderless = { ...RING, id: id(5), collector_number: "1042" };
    const { want } = aWantedList([RING, borderless]);
    await want(RING.id, { strictness: "set" });
    await want(RING.id, { strictness: "exact" });

    expect((await want(borderless.id, { strictness: "set" })).kind).toBe(
      "listed"
    );
    expect((await want(borderless.id, { strictness: "exact" })).kind).toBe(
      "added"
    );
  });

  it.each([
    ["gone", GONE],
    ["unknown", UNKNOWN],
  ])("adds nothing for a printing that is %s", async (why, scryfallId) => {
    const { want, items } = aWantedList();

    expect(await want(scryfallId)).toEqual({ kind: "refused", why });
    expect(await items()).toEqual([]);
  });

  it("puts a card back after the one it followed, and first when that one has left", async () => {
    const { list, want, items } = aWantedList();
    const ring = await wanted(want(RING.id));
    const foil = await wanted(want(RING.id, { finish: "foil" }));
    const back = { ...WANTED_DEFAULTS, scryfallId: DELVER.id };

    await list.add("ana", { ...back, after: foil.id });
    expect((await items()).map((item) => item.cardName)).toEqual([
      foil.cardName,
      DELVER.name,
      ring.cardName,
    ]);

    await list.add("ana", { ...back, finish: "foil", after: "left-the-list" });
    expect((await items())[0]).toMatchObject({
      cardName: DELVER.name,
      finish: "foil",
    });
  });
});

describe("reading the list", () => {
  it("gives the picture, the set and the prices of each printing, with their day", async () => {
    const { list, want } = aWantedList();
    await want(RING.id);

    const { rows, total, next } = await list.read("ana", null);

    expect(rows[0].facts).toEqual({
      state: "served",
      setName: "Commander Masters",
      imageUri: "https://cards.scryfall.io/grid/front/ring.webp",
      finishes: ["nonfoil", "foil"],
      prices: { nonfoil: 1.5, foil: 4, etched: null },
      pricedAt: PRICED_AT.toISOString(),
    });
    expect({ total, next }).toEqual({ total: 1, next: null });
  });

  it("shows the front of a card with two faces, and no price for one that has none", async () => {
    const { list, want } = aWantedList();
    await want(DELVER.id);

    const { rows } = await list.read("ana", null);

    expect(rows[0].item.cardName).toBe(DELVER.name);
    expect(rows[0].facts).toMatchObject({
      imageUri: "https://cards.scryfall.io/grid/front/delver.webp",
      prices: { nonfoil: null, foil: null, etched: null },
    });
  });

  it("keeps an item whose printing the catalogue has lost, or gives no answer for", async () => {
    const { store } = aWantedList();
    const known = makeWantedList({
      store,
      printings: inMemoryPrintings([RING, DELVER]),
    });
    await known.add("ana", { ...WANTED_DEFAULTS, scryfallId: RING.id });
    await known.add("ana", { ...WANTED_DEFAULTS, scryfallId: DELVER.id });

    const { rows } = await makeWantedList({
      store,
      printings: inMemoryPrintings([], [RING.id]),
    }).read("ana", null);

    expect(rows.map(({ item, facts }) => [item.cardName, facts])).toEqual([
      [DELVER.name, { state: "gone" }],
      ["Sol Ring", { state: "unknown" }],
    ]);
  });

  it("is given in parts, each starting where the last one ended", async () => {
    const cards = Array.from({ length: WANTED_PAGE_SIZE + 1 }, (_, nth) => ({
      ...RING,
      id: id(100 + nth),
      oracle_id: `oracle-${nth}`,
    }));
    const { list, want } = aWantedList(cards);
    for (const card of cards) await want(card.id);

    const first = await list.read("ana", null);
    const last = await list.read("ana", first.next);

    expect(first.rows).toHaveLength(WANTED_PAGE_SIZE);
    expect(first.total).toBe(WANTED_PAGE_SIZE + 1);
    expect(last.rows.map(({ item }) => item.scryfallId)).toEqual([cards[0].id]);
    expect(last.next).toBeNull();
  });
});

describe("where an item came from", () => {
  const fromPlan = {
    ...WANTED_DEFAULTS,
    strictness: "exact",
    source: "plan",
    scryfallId: RING.id,
  } as const;

  it("is the player, for a card added by hand or pasted", async () => {
    const { items, list, want } = aWantedList();
    await want(DELVER.id);
    await list.paste("ana", {
      mode: "apply",
      cards: [
        {
          scryfallId: RING.id,
          quantity: 1,
          strictness: "exact",
          finish: "any",
        },
      ],
    });

    expect((await items()).map(({ source }) => source)).toEqual([
      "manual",
      "manual",
    ]);
  });

  it("stays the plan when the item is moved, removed and put back", async () => {
    const { items, list, want } = aWantedList();
    const ring = await wanted(list.add("ana", fromPlan));
    const delver = await wanted(want(DELVER.id));

    await list.place("ana", ring.id, delver.id);
    await list.place("ana", ring.id, null);
    expect(await items()).toMatchObject([{ source: "plan" }, {}]);

    await list.remove("ana", ring.id);
    const { id: _id, position: _position, ...said } = ring;
    await list.add("ana", { ...said, after: null });
    expect(await items()).toMatchObject([
      { cardName: "Sol Ring", source: "plan" },
      { source: "manual" },
    ]);
  });

  it.each([
    { fields: { quantity: 2 } },
    { fields: { priority: "high" } as const },
    { fields: { forTrade: true } },
    { scryfallId: OLD_RING.id, fields: {} },
  ])("becomes the player at any edit (%#)", async (change) => {
    const { items, list } = aWantedList();
    const ring = await wanted(list.add("ana", fromPlan));

    expect(await list.change("ana", ring.id, change)).toMatchObject({
      kind: "changed",
      item: { source: "manual" },
    });
    expect(await items()).toMatchObject([{ source: "manual" }]);
  });
});

describe("changing an item", () => {
  it("changes what the player changed, and leaves its place and the rest", async () => {
    const { list, want, items } = aWantedList();
    const ring = await wanted(want(RING.id, { quantity: 2 }));

    const outcome = await list.change("ana", ring.id, {
      fields: { finish: "foil", forTrade: true },
    });

    const changed = { ...ring, finish: "foil", forTrade: true };
    expect(outcome).toEqual({ kind: "changed", item: changed, facts: null });
    expect(await items()).toEqual([changed]);
  });

  it("keeps the changes two tabs make to different fields of one item", async () => {
    const { list, want, items } = aWantedList();
    const ring = await wanted(want(RING.id));

    await Promise.all([
      list.change("ana", ring.id, { fields: { finish: "foil" } }),
      list.change("ana", ring.id, { fields: { language: "fr" } }),
    ]);

    expect(await items()).toEqual([
      { ...ring, finish: "foil", language: "fr" },
    ]);
    // What makes a wish the same followed both changes.
    expect((await want(RING.id, { finish: "foil", language: "fr" })).kind).toBe(
      "listed"
    );
  });

  it("gives up, rather than write over the others, when they never stop writing", async () => {
    const { store, want } = aWantedList();
    const ring = await wanted(want(RING.id));
    const list = makeWantedList({
      store: { ...store, change: async () => "stale" },
      printings: inMemoryPrintings([]),
    });

    expect(
      await list.change("ana", ring.id, { fields: { quantity: 4 } })
    ).toEqual({ kind: "refused", why: "busy" });
  });

  it("finds nothing to change when another tab removed the item meanwhile", async () => {
    const { store, want } = aWantedList();
    const ring = await wanted(want(RING.id));
    const list = makeWantedList({
      store: {
        ...store,
        change: async () => {
          await store.remove("ana", ring.id);
          return "stale";
        },
      },
      printings: inMemoryPrintings([]),
    });

    expect(
      await list.change("ana", ring.id, { fields: { quantity: 4 } })
    ).toEqual({ kind: "refused", why: "notFound" });
  });

  it("is refused when another item already says the same wish", async () => {
    const { list, want, items } = aWantedList();
    await want(RING.id, { finish: "foil" });
    const any = await wanted(want(RING.id));
    const before = await items();

    expect(
      await list.change("ana", any.id, { fields: { finish: "foil" } })
    ).toEqual({ kind: "refused", why: "sameWish" });
    expect(await items()).toEqual(before);
  });

  it("moves to another printing of the same card, and tells its facts", async () => {
    const { list, want } = aWantedList();
    const ring = await wanted(want(RING.id));

    const outcome = await list.change("ana", ring.id, {
      scryfallId: OLD_RING.id,
      fields: { strictness: "exact" },
    });

    expect(outcome).toMatchObject({
      kind: "changed",
      item: {
        id: ring.id,
        scryfallId: OLD_RING.id,
        setCode: "lea",
        collectorNumber: "270",
        strictness: "exact",
      },
      facts: { state: "served", setName: "Limited Edition Alpha" },
    });
  });

  it.each([
    ["otherCard", DELVER.id],
    ["gone", GONE],
    ["unknown", UNKNOWN],
  ])("refuses a printing that is %s", async (why, scryfallId) => {
    const { list, want, items } = aWantedList();
    const ring = await wanted(want(RING.id));

    expect(
      await list.change("ana", ring.id, { scryfallId, fields: {} })
    ).toEqual({ kind: "refused", why });
    expect(await items()).toEqual([ring]);
  });

  it("answers for another player's item as for one that does not exist", async () => {
    const { list, want, items } = aWantedList();
    const ring = await wanted(want(RING.id));
    const change = { scryfallId: DELVER.id, fields: { quantity: 9 } };
    const notFound = { kind: "refused", why: "notFound" };

    expect(await list.change("bo", ring.id, change)).toEqual(notFound);
    expect(await list.change("bo", "never-was", change)).toEqual(notFound);
    expect(await items()).toEqual([ring]);
  });
});
