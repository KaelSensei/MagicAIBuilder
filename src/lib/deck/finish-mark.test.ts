/** The finish a decklist line marks, read by the one line reader and written back beside a printing. */
import { describe, expect, it } from "vitest";
import { readDecklistLine } from "./import";
import { listedCardLine } from "./exports/card-line";

const read = (line: string) => {
  const said = readDecklistLine(line, "main");
  return said.kind === "card" ? said : null;
};

describe("the finish a line marks", () => {
  it.each([
    ["1 Sol Ring (C21) 263 *F*", "foil"],
    ["1 Sol Ring (C21) 263 *f*", "foil"],
    ["1 Sol Ring (C21) 263 *E*", "etched"],
    ["1x Sol Ring (c21) 263 *F* [Ramp]", "foil"],
    ["1x Sol Ring (c21) 263 [Ramp] *E*", "etched"],
    ["1 Sol Ring *F* #Staple", "foil"],
    ["1 Sol Ring (C21) 263", undefined],
    ["1 Sol Ring", undefined],
  ])("is read from %s", (line, finish) => {
    expect(read(line)).toMatchObject({ name: "Sol Ring" });
    expect(read(line)?.finish).toBe(finish);
  });
});

describe("a card written as a line", () => {
  it.each([
    [{ quantity: 3, name: "Sol Ring" }, "3 Sol Ring"],
    [
      {
        quantity: 1,
        name: "Fire // Ice",
        printing: { setCode: "dmr", collectorNumber: "215" },
        finish: "etched",
      },
      "1 Fire // Ice (DMR) 215 *E*",
    ],
    [{ quantity: 1, name: "Sol Ring", finish: "foil" }, "1 Sol Ring *F*"],
  ] as const)("%j is read back as it was", (card, line) => {
    expect(listedCardLine(card)).toBe(line);
    const { quantity, ...rest } = card;
    expect(read(line)).toMatchObject({ asked: quantity, ...rest });
  });
});
