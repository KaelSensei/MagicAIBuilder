/**
 * The printings of a copied deck or package under the player's rule (I-57 slice 8): solitary, on
 * decisions already made.
 */
import { describe, expect, it } from "vitest";
import type { PrintingResolution } from "@/lib/printing/resolve-printings";
import { aScryfallCard } from "@/test/builders/scryfall";
import { copiedPrintingsOf } from "./copied-printings";
import { ruledCopyOf, type CopiedRow } from "./ruled-copy";

const row = (
  name: string,
  scryfallId: string,
  facts: Partial<CopiedRow> = {}
): CopiedRow => ({
  name,
  scryfallId,
  quantity: 1,
  zone: "main",
  category: "other",
  isCommander: false,
  isPartner: false,
  printingSource: "source",
  ...facts,
});

const chosen = (
  name: string,
  id: string,
  source: "owned" | "rule" = "rule"
): readonly [string, PrintingResolution] => [
  name,
  {
    kind: "chosen",
    source,
    printing: aScryfallCard({ id, name, prices: { usd: "2.50" } }),
  },
];

/** The printing each row gets, in the rows' order; "kept" for one that keeps its own. */
const printingsOf = (...args: Parameters<typeof ruledCopyOf>) => {
  const [rows] = args;
  const copy = ruledCopyOf(...args);
  return rows.map((_, index) => {
    const columns = copy?.columns.get(index);
    return columns
      ? `${columns.scryfallId}: ${columns.printingSource}`
      : "kept";
  });
};

describe("ruledCopyOf", () => {
  it("gives each row its card's printing, with its price and its reason, in the order given", () => {
    const rows = [
      row("Considered", "a", { zone: "maybeboard" }),
      row("Sol Ring", "b"),
    ];
    const decisions = new Map([
      chosen("Sol Ring", "sol", "owned"),
      chosen("Considered", "considered"),
    ]);

    expect(printingsOf(rows, decisions)).toEqual([
      "considered: rule",
      "sol: owned",
    ]);
    expect(ruledCopyOf(rows, decisions)?.columns.get(1)?.price).toBe(2.5);
  });

  it("records the rule's reason on a row that held its printing already", () => {
    expect(
      printingsOf(
        [row("Sol Ring", "sol")],
        new Map([chosen("Sol Ring", "sol")])
      )
    ).toEqual(["sol: rule"]);
  });

  it("keeps the source's printing of a card without a paper one, and says so", () => {
    const copy = ruledCopyOf(
      [row("Sol Ring", "a", { quantity: 3 }), row("Digital Card", "b")],
      new Map<string, PrintingResolution>([
        chosen("Sol Ring", "sol"),
        ["Digital Card", { kind: "none" }],
      ])
    );

    expect(copy?.columns.has(1)).toBe(false);
    expect(copy?.printings).toEqual({
      bySource: [
        { source: "rule", copies: 3, names: ["Sol Ring"] },
        { source: "source", copies: 1, names: ["Digital Card"] },
      ],
      undecided: [{ name: "Digital Card", why: "none" }],
    });
  });

  it("says that a card past the limit of names was not looked at", () => {
    expect(
      ruledCopyOf([row("Sol Ring", "a")], new Map())?.printings.undecided
    ).toEqual([{ name: "Sol Ring", why: "overLimit" }]);
  });

  it("gives one printing to one row of a zone, and to a row of another zone too", () => {
    const rows = [
      row("Island", "a"),
      row("Island", "b"),
      row("Island", "c", { zone: "sideboard" }),
    ];

    expect(printingsOf(rows, new Map([chosen("Island", "isle")]))).toEqual([
      "isle: rule",
      "kept",
      "isle: rule",
    ]);
  });

  it("does not repeat a printing the deck it joins already holds in that zone", () => {
    const decisions = new Map([chosen("Island", "isle")]);
    const held = [row("Island", "isle")];

    expect(printingsOf([row("Island", "a")], decisions, held)).toEqual([
      "kept",
    ]);
    expect(
      ruledCopyOf([row("Island", "a")], decisions, held)?.printings.undecided
    ).toEqual([{ name: "Island", why: "twin" }]);
  });

  it("is null as soon as one card's printings could not be looked up", () => {
    expect(
      ruledCopyOf(
        [row("Sol Ring", "a"), row("Island", "b")],
        new Map<string, PrintingResolution>([
          chosen("Sol Ring", "sol"),
          ["Island", { kind: "unavailable" }],
        ])
      )
    ).toBeNull();
  });
});

describe("copiedPrintingsOf", () => {
  it("reads what the server wrote", () => {
    const printings = ruledCopyOf(
      [row("Sol Ring", "a"), row("Odd Card", "b")],
      new Map<string, PrintingResolution>([
        chosen("Sol Ring", "sol"),
        ["Odd Card", { kind: "none" }],
      ])
    )?.printings;

    expect(copiedPrintingsOf({ printings })).toEqual({
      added: new Map([
        ["rule", { copies: 1, names: ["Sol Ring"] }],
        ["source", { copies: 1, names: ["Odd Card"] }],
      ]),
      undecided: [{ name: "Odd Card", why: "none" }],
    });
  });

  it.each([null, {}, { printings: { bySource: "x", undecided: [] } }])(
    "is null for %j, an answer without a rule",
    (answer) => {
      expect(copiedPrintingsOf(answer)).toBeNull();
    }
  );

  it("leaves out what this page does not know", () => {
    expect(
      copiedPrintingsOf({
        printings: {
          bySource: [
            { source: "horoscope", copies: 1, names: ["Sol Ring"] },
            { source: "rule", copies: "1", names: [] },
          ],
          undecided: [{ name: "Sol Ring", why: "mood" }, "Island"],
        },
      })
    ).toEqual({ added: new Map(), undecided: [] });
  });
});
