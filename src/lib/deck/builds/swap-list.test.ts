/**
 * The swap list, as text and as CSV, and the text read back (I-55 3.7).
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { differenceBetween } from "./build-difference";
import { buildCardOf } from "./build-rows";
import { swapListCsv, swapListText } from "./swap-list";
import { parseSwapList } from "./swap-list-parse";

const card = (name: string, quantity = 1, over: Partial<NewDeckCard> = {}) =>
  buildCardOf(
    newDeckCard(name, { quantity, scryfallId: `id-${name}`, ...over })
  );
const side = (name: string, quantity = 1) =>
  card(name, quantity, { zone: "sideboard" });
const leader = (name: string) =>
  card(name, 1, { isCommander: true, category: "commander" });

const DIFFERENCE = differenceBetween(
  [
    leader("Atraxa, Praetors' Voice"),
    card("Rhystic Study"),
    card("Forest", 6),
    card("Fire // Ice"),
    side("Opt"),
  ],
  [
    leader("Kenrith, the Returned King"),
    card("Mystic Remora"),
    card("Forest", 4),
    side("Fire // Ice"),
  ]
);
const TEXT = `OUT 2 Forest
OUT 1 Rhystic Study
MOVE 1 Fire // Ice > Sideboard
IN 1 Mystic Remora

Commander
OUT 1 Atraxa, Praetors' Voice
IN 1 Kenrith, the Returned King

Sideboard
OUT 1 Opt`;

describe("swapListText", () => {
  it("writes what goes out, moves and comes in, zone by zone", () => {
    expect(swapListText(DIFFERENCE)).toBe(TEXT);
  });

  it("has no line for another printing alone", () => {
    const difference = differenceBetween(
      [card("Sol Ring", 1, { scryfallId: "old" })],
      [card("Sol Ring", 1, { scryfallId: "new" })]
    );
    expect(swapListText(difference)).toBe("");
  });
});

describe("swapListCsv", () => {
  it("writes one row per difference, in UTF-8 that Excel recognises", () => {
    const [header, ...rows] = swapListCsv(DIFFERENCE).split("\n");
    expect(header).toBe(
      "\uFEFFChange,Name,Quantity,From,To,Copies before,Copies after,Scryfall ID before,Scryfall ID after"
    );
    expect(rows).toContain(
      '"Moved","Fire // Ice",1,"Main deck","Sideboard",1,1,"id-Fire // Ice","id-Fire // Ice"'
    );
    expect(rows).toContain(
      '"Quantity","Forest",2,"Main deck","",6,4,"id-Forest","id-Forest"'
    );
    expect(rows).toContain(
      '"In","Kenrith, the Returned King",1,"","Commander",,1,"","id-Kenrith, the Returned King"'
    );
    expect(rows).toHaveLength(7);
  });

  it("writes a name that starts like a formula as text, and doubles quotes", () => {
    const csv = swapListCsv(
      differenceBetween([], [card("+2 Mace"), card('"Ach! Hans, Run!"')])
    );
    expect(csv).toContain(`"'+2 Mace"`);
    expect(csv).toContain('"""Ach! Hans, Run!"""');
  });

  it("gives both printings of a card that only changed printing", () => {
    const csv = swapListCsv(
      differenceBetween(
        [card("Sol Ring", 1, { scryfallId: "old" })],
        [card("Sol Ring", 1, { scryfallId: "new" })]
      )
    );
    expect(csv.split("\n")[1]).toBe(
      '"Printing","Sol Ring",1,"Main deck","Main deck",1,1,"old","new"'
    );
  });
});

describe("parseSwapList", () => {
  it("reads its own text back, line for line", () => {
    const read = parseSwapList(TEXT);
    expect(read?.unreadLines).toEqual([]);
    expect(
      read?.swaps.map(({ verb, quantity, name, place, to }) =>
        [verb, quantity, name, place, to].join("|")
      )
    ).toEqual([
      "out|2|Forest|main|",
      "out|1|Rhystic Study|main|",
      "move|1|Fire // Ice|main|sideboard",
      "in|1|Mystic Remora|main|",
      "out|1|Atraxa, Praetors' Voice|commander|",
      "in|1|Kenrith, the Returned King|commander|",
      "out|1|Opt|sideboard|",
    ]);
  });

  it("leaves a decklist to the decklist parser, whatever its cards are called", () => {
    expect(parseSwapList("1 Sol Ring\nIn Garruk's Wake")).toBeNull();
    expect(parseSwapList("")).toBeNull();
  });

  it("reads small letters, Windows line ends and a named printing", () => {
    const read = parseSwapList("in 1x Opt (XLN) 65\r\nout 1 Sol Ring\r\n");
    expect(read?.swaps).toMatchObject([
      { verb: "in", name: "Opt", printing: { setCode: "xln" } },
      { verb: "out", name: "Sol Ring" },
    ]);
  });

  it.each([
    "1 Sol Ring",
    "MOVE 1 Sol Ring",
    "MOVE 1 Opt > Nowhere",
    "MOVE 1 Opt > Main deck",
    "OUT 0 Opt",
  ])("names a line it cannot read among swaps: %s", (line) => {
    expect(parseSwapList(`OUT 1 Forest\n${line}`)?.unreadLines).toEqual([line]);
  });
});
