/** A pasted list read into the cards it names and the lines it cannot use (I-56 1.6). Solitary: pure. */
import { describe, expect, it } from "vitest";
import { MAX_PASTED_LINES, readPastedList } from "./pasted-list";

function read(text: string) {
  const pasted = readPastedList(text);
  if (pasted.kind !== "read") throw new Error(pasted.kind);
  return pasted.list;
}

describe("a pasted list", () => {
  it("gives each card with its line, copies, printing and finish, in order", () => {
    expect(
      read("2 Sol Ring (CMM) 396 *F*\n\n4x Island\r\nLightning Bolt").cards
    ).toEqual([
      {
        line: 1,
        text: "2 Sol Ring (CMM) 396 *F*",
        name: "Sol Ring",
        quantity: 2,
        printing: { setCode: "cmm", collectorNumber: "396" },
        finish: "foil",
      },
      { line: 3, text: "4x Island", name: "Island", quantity: 4 },
      { line: 4, text: "Lightning Bolt", name: "Lightning Bolt", quantity: 1 },
    ]);
  });

  it("takes the cards of every section of a deck alike, in the order they are written", () => {
    const text =
      "Commander\n1 Krenko\nPartner\n1 Tana\n// Deck\n1 Forest *CMDR*\nSideboard\n3 Duress\nConsidering\n1 Opt";
    expect(
      read(text).cards.map(({ name, quantity }) => [name, quantity])
    ).toEqual([
      ["Krenko", 1],
      ["Tana", 1],
      ["Forest", 1],
      ["Duress", 3],
      ["Opt", 1],
    ]);
  });

  it("names the lines it cannot use: no card name, and 0 copies", () => {
    expect(read("1 Opt\n3 <b></b>\n0 Island\n<i></i>")).toMatchObject({
      cards: [{ name: "Opt" }],
      leftOut: [
        { line: 2, text: "3 <b></b>", why: "noName" },
        { line: 3, text: "0 Island", why: "noCopies" },
        { line: 4, text: "<i></i>", why: "noName" },
      ],
    });
  });

  it("does not bound the copies, so that a cut can be said", () => {
    expect(read("150 Island").cards[0]?.quantity).toBe(150);
  });

  it.each(["", " \n\n", "Deck\n// a note\n# another"])(
    "is empty without a line of a card: %j",
    (text) => {
      expect(readPastedList(text)).toEqual({ kind: "empty" });
    }
  );

  it("is not empty when its only line cannot be used", () => {
    expect(read("0 Island").cards).toEqual([]);
  });

  it("is refused whole past the limit, which headings and blank lines do not count towards", () => {
    const most = Array.from({ length: MAX_PASTED_LINES }, () => "1 Opt");
    expect(read(["Deck", "", ...most].join("\n")).cards).toHaveLength(200);
    expect(readPastedList([...most, "0 Opt"].join("\n"))).toEqual({
      kind: "tooLong",
      lines: 201,
    });
  });
});
