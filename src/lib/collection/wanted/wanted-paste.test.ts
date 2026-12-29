/** A pasted list added to a wanted list (I-56 1.6), through the use cases, on the in-memory store. */
import { describe, expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import { inMemoryPrintings } from "./testing/in-memory-printings";
import { inMemoryWantedItemStore } from "./testing/in-memory-wanted-item-store";
import { WANTED_DEFAULTS } from "./wanted-item";
import { makeWantedList, WANTED_PAGE_SIZE } from "./wanted-list";
import type { PastedCardRequest } from "./wanted-paste";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;
const card = (nth: number, name: string) =>
  aScryfallCard({
    id: id(nth),
    oracle_id: name,
    name,
    set: "cmm",
    collector_number: String(nth),
  });
const RING = card(1, "Sol Ring");
const OLD_RING = { ...RING, id: id(2), set: "lea", collector_number: "270" };
const BOLT = card(3, "Bolt");
const OPT = card(4, "Opt");
const UNKNOWN = id(98);
const GONE = id(99);

const line = (
  scryfallId: string,
  said: Partial<PastedCardRequest> = {}
): PastedCardRequest => ({
  scryfallId,
  quantity: 1,
  strictness: "anyPrinting",
  finish: "any",
  ...said,
});

function aWantedList(cards = [RING, OLD_RING, BOLT, OPT]) {
  const { store } = inMemoryWantedItemStore();
  const list = makeWantedList({
    store,
    printings: inMemoryPrintings(cards, [UNKNOWN]),
  });
  const paste =
    (mode: "preview" | "apply") =>
    (...cards: readonly PastedCardRequest[]) =>
      list.paste("ana", { mode, cards });
  return {
    list,
    store,
    preview: paste("preview"),
    apply: paste("apply"),
    said: async (userId = "ana") =>
      (await store.all(userId)).map(({ cardName, quantity }) => [
        cardName,
        quantity,
      ]),
  };
}

describe("pasting into the wanted list", () => {
  it("weighs the list without writing, then adds on top in the pasted order, for its owner alone", async () => {
    const { apply, list, preview, said } = aWantedList();
    await list.add("ana", { ...WANTED_DEFAULTS, scryfallId: OPT.id });
    const pasted = [line(RING.id, { quantity: 2 }), line(BOLT.id)];

    const weighed = await preview(...pasted);
    expect(weighed).toMatchObject({ kind: "pasted", listed: [] });
    expect(await said()).toEqual([["Opt", 1]]);

    expect(await apply(...pasted)).toEqual(weighed);
    expect(await said()).toEqual([
      ["Sol Ring", 2],
      ["Bolt", 1],
      ["Opt", 1],
    ]);
    expect(await said("bo")).toEqual([]);
  });

  it("keeps the printing and the finish a line names, and gives the rest the defaults", async () => {
    const { apply, store } = aWantedList();

    await apply(line(OLD_RING.id, { strictness: "exact", finish: "foil" }));

    expect(await store.all("ana")).toMatchObject([
      {
        ...WANTED_DEFAULTS,
        cardName: "Sol Ring",
        oracleId: "Sol Ring",
        scryfallId: OLD_RING.id,
        setCode: "lea",
        collectorNumber: "270",
        strictness: "exact",
        finish: "foil",
      },
    ]);
  });

  it("leaves a wish the list holds as it is, copies included, and says so before and after", async () => {
    const { apply, list, preview, said } = aWantedList();
    await list.add("ana", {
      ...WANTED_DEFAULTS,
      scryfallId: RING.id,
      quantity: 2,
    });
    const pasted = [line(OLD_RING.id, { quantity: 5 }), line(BOLT.id)];

    const weighed = await preview(...pasted);
    expect(weighed).toEqual({
      kind: "pasted",
      added: [expect.stringMatching(/^Bolt\|/)],
      listed: [expect.stringMatching(/^Sol Ring\|/)],
    });
    expect(await apply(...pasted)).toEqual(weighed);
    expect(await said()).toEqual([
      ["Bolt", 1],
      ["Sol Ring", 2],
    ]);
  });

  it("adds up the lines of one wish, whatever sent them, within the bound", async () => {
    const { apply, said } = aWantedList();
    await apply(
      line(RING.id, { quantity: 60 }),
      line(OLD_RING.id, { quantity: 60 })
    );
    expect(await said()).toEqual([["Sol Ring", 99]]);
  });

  it("adds nothing twice when the same paste is sent again", async () => {
    const { apply, said } = aWantedList();
    await apply(line(RING.id), line(BOLT.id));
    expect(await apply(line(RING.id), line(BOLT.id))).toMatchObject({
      added: [],
      listed: [expect.any(String), expect.any(String)],
    });
    expect(await said()).toHaveLength(2);
  });

  it.each([
    ["gone", GONE],
    ["unknown", UNKNOWN],
  ])(
    "adds none of the cards when a printing is %s",
    async (why, scryfallId) => {
      const { apply, preview, said } = aWantedList();
      const pasted = [line(RING.id), line(scryfallId), line(BOLT.id)];

      expect(await preview(...pasted)).toEqual({ kind: "refused", why });
      expect(await apply(...pasted)).toEqual({ kind: "refused", why });
      expect(await said()).toEqual([]);
    }
  );
});

describe("the list as text", () => {
  it("holds every item, past what one read gives, in the owner's order", async () => {
    const many = Array.from({ length: WANTED_PAGE_SIZE + 10 }, (_, nth) =>
      card(100 + nth, `Card ${nth}`)
    );
    const { apply, list } = aWantedList(many);
    await apply(...many.map((each) => line(each.id)));

    expect((await list.text("ana")).split("\n")).toEqual(
      many.map(({ name }) => `1 ${name}`)
    );
    expect(await list.text("bo")).toBe("");
  });

  it("names a printing only when it must be that one, and a finish the format has a mark for", async () => {
    const { list } = aWantedList();
    const add = (fields: Partial<typeof WANTED_DEFAULTS>) =>
      list.add("ana", { ...WANTED_DEFAULTS, ...fields, scryfallId: RING.id });
    await add({ finish: "nonfoil" });
    await add({ strictness: "set", language: "fr", minCondition: "NM" });
    await add({ strictness: "exact", finish: "etched", quantity: 3 });
    await add({ finish: "foil" });

    expect(await list.text("ana")).toBe(
      "1 Sol Ring *F*\n3 Sol Ring (CMM) 1 *E*\n1 Sol Ring\n1 Sol Ring"
    );
  });
});
