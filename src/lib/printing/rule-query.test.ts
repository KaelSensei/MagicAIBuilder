/**
 * The Scryfall searches a printing rule compiles to (I-57 requirements 1.1 to
 * 1.5 and 2.3). Each filter can be pasted on scryfall.com after a card's name.
 */
import { describe, expect, it } from "vitest";
import type {
  PrintingExclusion,
  PrintingOrder,
  PrintingRule,
} from "./printing-rule";
import { printingQueries } from "./rule-query";
import { SCRYFALL_SYNTAX_PASSAGES } from "./testing/scryfall-syntax";

const ORDERS: readonly PrintingOrder[] = [
  { kind: "newest" },
  { kind: "oldest" },
  { kind: "cheapest" },
  { kind: "bling" },
  { kind: "frame", frame: "default" },
  { kind: "frame", frame: "classic" },
  { kind: "frame", frame: "borderless" },
  { kind: "frame", frame: "fullArt" },
];

const EXCLUSIONS: readonly PrintingExclusion[] = [
  "promo",
  "theList",
  "secretLair",
  "universesBeyond",
];

const ruleOf = (
  order: PrintingOrder,
  exclusions: readonly PrintingExclusion[] = []
): PrintingRule => ({
  order,
  exclusions: new Set(exclusions),
  ownedFirst: false,
});

/** "<reason>: <filter>" of each search, in the order to try them. */
const compiled = (rule: PrintingRule) =>
  printingQueries(rule).map(({ filter, source }) => `${source}: ${filter}`);

describe("the searches of an order", () => {
  it.each<[PrintingOrder, readonly string[]]>([
    [{ kind: "newest" }, ["rule: game:paper prefer:newest"]],
    [{ kind: "oldest" }, ["rule: game:paper prefer:oldest"]],
    [{ kind: "cheapest" }, ["rule: game:paper prefer:usd-low"]],
    [{ kind: "bling" }, ["rule: game:paper prefer:atypical"]],
    [
      { kind: "frame", frame: "default" },
      [
        "rule: game:paper is:default prefer:newest",
        "rule: game:paper prefer:newest",
      ],
    ],
    [
      { kind: "frame", frame: "classic" },
      [
        "rule: game:paper is:old prefer:newest",
        "rule: game:paper prefer:newest",
      ],
    ],
    [
      { kind: "frame", frame: "borderless" },
      [
        "rule: game:paper border:borderless prefer:newest",
        "rule: game:paper prefer:newest",
      ],
    ],
    [
      { kind: "frame", frame: "fullArt" },
      [
        "rule: game:paper is:full prefer:newest",
        "rule: game:paper prefer:newest",
      ],
    ],
  ])("are, for %o, %j", (order, expected) => {
    expect(compiled(ruleOf(order))).toEqual(expected);
  });
});

describe("the searches of a rule with exclusions", () => {
  it.each<[PrintingExclusion, string]>([
    ["universesBeyond", "not:universesbeyond"],
    [
      "secretLair",
      "-set:sld -set:slu -set:slc -set:slp -set:pssc -st:memorabilia",
    ],
    ["theList", "-set:plst -set:ulst -st:memorabilia"],
    ["promo", "not:promo"],
  ])("leave out %s with %s, then try without it", (exclusion, terms) => {
    expect(compiled(ruleOf({ kind: "newest" }, [exclusion]))).toEqual([
      `rule: game:paper ${terms} prefer:newest`,
      "fallback: game:paper prefer:newest",
    ]);
  });

  it("are the same whatever the order the exclusions were chosen in", () => {
    const expected = [
      "rule: game:paper not:universesbeyond -set:sld -set:slu -set:slc -set:slp -set:pssc -set:plst -set:ulst not:promo -st:memorabilia prefer:usd-low",
      "fallback: game:paper prefer:usd-low",
    ];

    expect(compiled(ruleOf({ kind: "cheapest" }, EXCLUSIONS))).toEqual(
      expected
    );
    expect(
      compiled(ruleOf({ kind: "cheapest" }, EXCLUSIONS.toReversed()))
    ).toEqual(expected);
  });

  it("drop the frame before the exclusions", () => {
    const rule = ruleOf({ kind: "frame", frame: "borderless" }, ["promo"]);

    expect(compiled(rule)).toEqual([
      "rule: game:paper border:borderless not:promo prefer:newest",
      "rule: game:paper not:promo prefer:newest",
      "fallback: game:paper border:borderless prefer:newest",
      "fallback: game:paper prefer:newest",
    ]);
  });
});

describe("the keywords", () => {
  const passages = Object.values(SCRYFALL_SYNTAX_PASSAGES).join("\n");

  /** How the page writes a term: a value listed in words, or a hyphen explained once for every keyword. */
  const asDocumented = (term: string): readonly string[] => {
    const [keyword = "", value = ""] = term.replace(/^-/, "").split(":");
    switch (keyword) {
      case "set":
        return ["set:"];
      case "game":
      case "border":
        return [`${keyword}:`, value];
      case "not":
        return ["not:", `is:${value}`];
      default:
        return [`${keyword}:${value}`];
    }
  };

  it("are all on Scryfall's syntax page", () => {
    const terms = new Set(
      ORDERS.flatMap((order) =>
        printingQueries(ruleOf(order, EXCLUSIONS))
      ).flatMap(({ filter }) => filter.split(" "))
    );

    const undocumented = [...terms].filter(
      (term) => !asDocumented(term).every((words) => passages.includes(words))
    );
    expect(undocumented).toEqual([]);
    expect(terms.size).toBe(19);
  });
});
