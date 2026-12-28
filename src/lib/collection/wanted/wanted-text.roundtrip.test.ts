/**
 * A wanted list taken out as text and pasted into an empty one (I-56 1.6, scenario 11): the real
 * text, parser, lookup and use cases, on the in-memory store and a Scryfall that knows five cards.
 */
import { describe, expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { cardsToPaste, lookUpPaste } from "./paste-lookup";
import { readPastedList } from "./pasted-list";
import { collectionOf } from "./testing/collection-stand-in";
import { inMemoryPrintings } from "./testing/in-memory-printings";
import { inMemoryWantedItemStore } from "./testing/in-memory-wanted-item-store";
import { WANTED_DEFAULTS, type WantedFields } from "./wanted-item";
import { makeWantedList } from "./wanted-list";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;
const card = (nth: number, name: string, set: string, number: string) =>
  aScryfallCard({
    id: id(nth),
    oracle_id: `oracle-${name}`,
    name,
    set,
    collector_number: number,
  });
const RING = card(1, "Sol Ring", "cmm", "396");
const LIST_RING = card(2, "Sol Ring", "plst", "C21-263");
const DELVER = card(
  3,
  "Delver of Secrets // Insectile Aberration",
  "mid",
  "47"
);
const FIRE = card(4, "Fire // Ice", "dmr", "215");
const STAR = card(5, "Lightning Bolt", "pw23", "3★");
const NO_DIGIT = card(6, "Arena", "phpr", "A");
const CARDS = [RING, LIST_RING, DELVER, FIRE, STAR, NO_DIGIT];

setupMsw(collectionOf(CARDS));

const aList = () =>
  makeWantedList({
    store: inMemoryWantedItemStore().store,
    printings: inMemoryPrintings(CARDS),
  });

describe("a wanted list, out as text and back in", () => {
  it("gives back the same cards, copies, exact printings, finishes and order", async () => {
    const list = aList();
    const wants: readonly [string, Partial<WantedFields>][] = [
      [RING.id, { quantity: 99 }],
      [RING.id, { strictness: "exact", finish: "foil" }],
      [LIST_RING.id, { strictness: "exact", quantity: 2 }],
      [DELVER.id, { finish: "etched" }],
      [DELVER.id, { strictness: "exact" }],
      [FIRE.id, { strictness: "exact", finish: "etched", quantity: 4 }],
      [STAR.id, { strictness: "exact" }],
      [NO_DIGIT.id, { strictness: "exact", finish: "foil" }],
    ];
    for (const [scryfallId, fields] of wants.toReversed()) {
      await list.add("ana", { ...WANTED_DEFAULTS, ...fields, scryfallId });
    }

    const text = await list.text("ana");
    const pasted = readPastedList(text);
    if (pasted.kind !== "read") throw new Error(pasted.kind);
    const reading = await lookUpPaste(pasted.list, "en");
    await list.paste("bo", { mode: "apply", cards: cardsToPaste(reading) });

    expect(reading.leftOut).toEqual([]);
    const said = async (userId: string) =>
      (await list.read(userId, null)).rows.map(({ item }) => ({
        ...item,
        id: null,
        position: null,
      }));
    expect(await said("ana")).toHaveLength(wants.length);
    expect(await said("bo")).toEqual(await said("ana"));
  });
});
