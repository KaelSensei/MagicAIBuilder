/**
 * What the lines of a pasted list ask for, once Scryfall has answered (I-56 1.6). The real parser
 * and the real deck import lookup; MSW stands for Scryfall.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { CardLookupError } from "@/lib/deck/card-lookup-error";
import type { ScryfallCollectionIdentifier } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { lookUpPaste } from "./paste-lookup";
import { readPastedList } from "./pasted-list";
import { collectionOf } from "./testing/collection-stand-in";
import { WANTED_DEFAULTS } from "./wanted-item";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;
const RING = aScryfallCard({
  id: id(1),
  oracle_id: "ring",
  name: "Sol Ring",
  set: "cmm",
  set_name: "Commander Masters",
  collector_number: "396",
});
const OLD_RING = { ...RING, id: id(2), set: "lea", collector_number: "270" };
const BOLT = aScryfallCard({
  id: id(3),
  oracle_id: "bolt",
  name: "Lightning Bolt",
  set: "clu",
  collector_number: "141",
});
const ARENA_ONLY = aScryfallCard({
  id: id(4),
  oracle_id: "y",
  name: "Arena Only",
  set: "yone",
  collector_number: "1",
  digital: true,
});
const NO_ORACLE = aScryfallCard({ id: id(5), name: "Nameless" });
const COUNTERSPELL = aScryfallCard({
  id: id(6),
  oracle_id: "counterspell",
  name: "Counterspell",
  set: "cmr",
  collector_number: "395",
});
const CARDS = [RING, OLD_RING, BOLT, ARENA_ONLY, NO_ORACLE, COUNTERSPELL];

const requests: (readonly ScryfallCollectionIdentifier[])[] = [];
const server = setupMsw(collectionOf(CARDS, requests));
beforeEach(() => {
  requests.length = 0;
});

async function lookUp(text: string, lang = "en") {
  const pasted = readPastedList(text);
  if (pasted.kind !== "read") throw new Error(pasted.kind);
  return lookUpPaste(pasted.list, lang);
}

describe("what a pasted line asks for", () => {
  it("asks for the exact printing a line names, and for any printing without one", async () => {
    const { wishes, leftOut } = await lookUp(
      "2 Sol Ring (LEA) 270 *F*\n1 Lightning Bolt"
    );

    expect(leftOut).toEqual([]);
    expect(wishes.map(({ wish }) => wish)).toMatchObject([
      {
        ...WANTED_DEFAULTS,
        cardName: "Sol Ring",
        oracleId: "ring",
        scryfallId: OLD_RING.id,
        quantity: 2,
        strictness: "exact",
        finish: "foil",
        facts: { state: "served" },
      },
      { ...WANTED_DEFAULTS, scryfallId: BOLT.id, strictness: "anyPrinting" },
    ]);
  });

  it("makes one wish of the lines that ask for the same", async () => {
    const { wishes } = await lookUp(
      "60 Sol Ring\n1 Lightning Bolt\n60 sol ring"
    );
    expect(wishes).toMatchObject([
      { wish: { cardName: "Sol Ring", quantity: 99 }, isCut: true },
      { wish: { cardName: "Lightning Bolt", quantity: 1 }, isCut: false },
    ]);
  });

  it("names each line left out with its reason, in the order of the text", async () => {
    const { wishes, leftOut } = await lookUp(
      [
        "0 Sol Ring",
        "1 Sol Rong",
        "1 Sol Ring (CMM) 999",
        "1 Sol Ring (CLU) 141",
        "1 Arena Only",
        "1 Nameless",
        "2 <b></b>",
        "1 Lightning Bolt",
        "1 Nobody (CMM) 998",
      ].join("\n")
    );

    expect(wishes).toHaveLength(1);
    expect(leftOut).toEqual([
      { line: 1, text: "0 Sol Ring", why: "noCopies" },
      { line: 2, text: "1 Sol Rong", why: "notFound" },
      { line: 3, text: "1 Sol Ring (CMM) 999", why: "noSuchPrinting" },
      { line: 4, text: "1 Sol Ring (CLU) 141", why: "noSuchPrinting" },
      { line: 5, text: "1 Arena Only", why: "notOnPaper" },
      { line: 6, text: "1 Nameless", why: "notFound" },
      { line: 7, text: "2 <b></b>", why: "noName" },
      { line: 9, text: "1 Nobody (CMM) 998", why: "notFound" },
    ]);
  });

  it("reads a name printed in the player's language, and does not choose between two cards that share one", async () => {
    server.use(
      // Nothing in the shared cache: Scryfall is asked.
      http.get(
        "*/api/cache/search",
        () => new HttpResponse(null, { status: 404 })
      ),
      http.get("https://api.scryfall.com/cards/search", () =>
        HttpResponse.json({
          object: "list",
          total_cards: 3,
          has_more: false,
          data: [
            { ...COUNTERSPELL, lang: "fr", printed_name: "Contresort" },
            { ...RING, lang: "fr", printed_name: "Jumeau" },
            { ...BOLT, lang: "fr", printed_name: "Jumeau" },
          ],
        })
      )
    );

    const { wishes, leftOut } = await lookUp("1 Contresort\n1 Jumeau", "fr");

    expect(wishes.map(({ wish }) => wish.cardName)).toEqual(["Counterspell"]);
    expect(leftOut).toEqual([{ line: 2, text: "1 Jumeau", why: "sharedName" }]);
  });

  it("asks Scryfall by groups of 75, and nothing when no line names a card", async () => {
    const names = Array.from({ length: 80 }, (_, nth) => `1 Card ${nth}`);
    await lookUp(names.join("\n"));
    expect(requests.map(({ length }) => length)).toEqual([75, 5]);

    requests.length = 0;
    expect(await lookUp("0 Sol Ring")).toMatchObject({ wishes: [] });
    expect(requests).toEqual([]);
  });

  it("says that Scryfall did not answer, rather than that the cards do not exist", async () => {
    server.use(
      http.post("https://api.scryfall.com/cards/collection", () =>
        HttpResponse.error()
      )
    );
    await expect(lookUp("1 Sol Ring")).rejects.toBeInstanceOf(CardLookupError);
  });
});
