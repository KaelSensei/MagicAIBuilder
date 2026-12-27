/**
 * Which printing a card enters a deck in, and why (I-57 requirements 1 and 2).
 *
 * Solitary: a pure decision. The printings are recorded Scryfall answers, so
 * what each rule gives can be checked on the card's Scryfall page.
 */
import { describe, expect, it } from "vitest";
import {
  choosePrinting,
  type PrintingCandidates,
  type PrintingDecision,
  type PrintingFacts,
} from "./choose-printing";
import type {
  PreferredFrame,
  PrintingExclusion,
  PrintingRule,
} from "./printing-rule";
import { RECORDED_PRINTINGS } from "./testing/recorded-printings";

type CardName = keyof typeof RECORDED_PRINTINGS;

const NEWEST: PrintingRule = {
  order: { kind: "newest" },
  exclusions: new Set(),
  ownedFirst: false,
};

const EVERY_EXCLUSION: ReadonlySet<PrintingExclusion> = new Set([
  "universesBeyond",
  "secretLair",
  "theList",
  "promo",
]);

/** A rule that differs from "the newest printing" in these fields. */
const rule = (changes: Partial<PrintingRule>): PrintingRule => ({
  ...NEWEST,
  ...changes,
});

/** "<reason> <printing>", such as "rule sld 2587", or "none". */
function told(decision: PrintingDecision<PrintingFacts>): string {
  return decision.kind === "chosen"
    ? `${decision.source} ${decision.printing.id}`
    : decision.kind;
}

/** Decides among these printings alone: nobody named or owns one, unless given. */
const decide = (
  printings: readonly PrintingFacts[],
  chosenRule: PrintingRule = NEWEST,
  known: Partial<PrintingCandidates<PrintingFacts>> = {}
) => told(choosePrinting({ owned: [], printings, ...known }, chosenRule));

/** One recorded printing, such as `printing("Sol Ring", "fdc 286")`. */
function printing(name: CardName, id: string): PrintingFacts {
  const found = RECORDED_PRINTINGS[name].find((recorded) => recorded.id === id);
  if (!found) throw new Error(`${name} has no recorded printing ${id}`);
  return found;
}

/** A printing with an id and nothing else, as card JSON cached long ago could be. */
const bare = (id: string, facts: Partial<PrintingFacts> = {}) => ({
  id,
  ...facts,
});

describe("the precedence of a printing's reasons", () => {
  const explicit = printing("Sol Ring", "lea 269");
  const named = printing("Sol Ring", "3ed 274");
  const pinned = printing("Sol Ring", "slz 114");
  const owned = [printing("Sol Ring", "soc 427")];
  const all = { explicit, named, pinned, owned };
  const ownedFirst = rule({ ownedFirst: true });
  const printings = RECORDED_PRINTINGS["Sol Ring"];

  it.each([
    ["the player's choice", all, "explicit lea 269"],
    [
      "the printing the source names",
      { ...all, explicit: undefined },
      "source 3ed 274",
    ],
    ["the player's pin", { pinned, owned }, "pin slz 114"],
    ["an owned printing", { owned }, "owned soc 427"],
    ["the rule's result", {}, "rule sld 2587"],
  ])(
    "puts %s first when nothing above it is known",
    (_reason, known, expected) => {
      expect(decide(printings, ownedFirst, known)).toBe(expected);
    }
  );

  it("leaves the owned printings aside when the rule does not ask for them", () => {
    expect(decide(printings, NEWEST, { owned })).toBe("rule sld 2587");
  });

  it("puts the owned printings in the rule's order", () => {
    const cheapestOwned = rule({
      order: { kind: "cheapest" },
      ownedFirst: true,
    });
    const known = {
      owned: [
        printing("Sol Ring", "slz 114"),
        printing("Sol Ring", "frc 21"),
        printing("Sol Ring", "lea 269"),
      ],
    };

    expect(decide(printings, cheapestOwned, known)).toBe("owned frc 21");
  });

  it("gives an owned printing the rule would exclude, since the player has it", () => {
    const known = { owned: [printing("Sol Ring", "sld 2587")] };
    const strict = rule({ exclusions: EVERY_EXCLUSION, ownedFirst: true });

    expect(decide(printings, strict, known)).toBe("owned sld 2587");
  });

  it("keeps a digital-only printing somebody named", () => {
    const digital = printing("Dark Ritual", "j21 783");

    expect(decide([], NEWEST, { named: digital })).toBe("source j21 783");
  });
});

describe("the printing each order gives", () => {
  it.each<[CardName, PrintingRule["order"], string]>([
    ["Command Tower", { kind: "newest" }, "trc 521"],
    ["The One Ring", { kind: "newest" }, "hoc 44"],
    ["Sol Ring", { kind: "oldest" }, "lea 269"],
    ["Dark Ritual", { kind: "oldest" }, "lea 98"],
    ["Dark Ritual", { kind: "cheapest" }, "sum 99"],
    ["Lotus Petal", { kind: "cheapest" }, "mb2 226"],
    ["Command Tower", { kind: "cheapest" }, "soc 129"],
    ["Command Tower", { kind: "bling" }, "sld 7179"],
    ["The One Ring", { kind: "bling" }, "hoc 44"],
    ["Dark Ritual", { kind: "frame", frame: "default" }, "a25 82"],
    ["Lotus Petal", { kind: "frame", frame: "default" }, "plst TMP-294"],
    ["Lotus Petal", { kind: "frame", frame: "classic" }, "plst TMP-294"],
    ["Dark Ritual", { kind: "frame", frame: "borderless" }, "sld 2678"],
    ["Dark Ritual", { kind: "frame", frame: "fullArt" }, "slz 38"],
  ])("gives %s under %o: %s", (name, order, expected) => {
    expect(decide(RECORDED_PRINTINGS[name], rule({ order }))).toBe(
      `rule ${expected}`
    );
  });

  it.each<[string, PreferredFrame, Partial<PrintingFacts>]>([
    ["1993", "classic", { frame: "1993" }],
    ["1997", "classic", { frame: "1997" }],
    ["borderless", "borderless", { border_color: "borderless" }],
    ["full art", "fullArt", { full_art: true }],
  ])(
    "puts an old %s printing before a newer other one",
    (_is, frame, facts) => {
      const pair = [
        bare("newer", { released_at: "2024-01-01" }),
        bare("framed", { released_at: "2001-01-01", ...facts }),
      ];

      expect(decide(pair, rule({ order: { kind: "frame", frame } }))).toBe(
        "rule framed"
      );
    }
  );

  it("gives the newest printing when the card has none in the preferred frame", () => {
    const order = { kind: "frame", frame: "classic" } as const;

    expect(decide(RECORDED_PRINTINGS["The One Ring"], rule({ order }))).toBe(
      "rule hoc 44"
    );
  });
});

describe("the exclusions", () => {
  it.each<[CardName, PrintingExclusion, string, string]>([
    ["Command Tower", "universesBeyond", "trc 521", "frc 22"],
    ["Command Tower", "secretLair", "sld 7179", "soc 129"],
    ["Lotus Petal", "theList", "plst TMP-294", "tmp 294"],
    ["Command Tower", "promo", "pw25 17", "cmd 269"],
  ])("leave out of %s, under %s, %s for %s", (name, exclusion, out, kept) => {
    const pair = [printing(name, out), printing(name, kept)];

    expect(decide(pair)).toBe(`rule ${out}`);
    expect(decide(pair, rule({ exclusions: new Set([exclusion]) }))).toBe(
      `rule ${kept}`
    );
  });

  it.each<[CardName, string]>([
    ["Sol Ring", "rule fdc 286"],
    ["Command Tower", "rule frc 22"],
    ["Dark Ritual", "rule slz 38"],
    ["Lotus Petal", "rule mb2 226"],
  ])("leave %s its newest other printing: %s", (name, expected) => {
    const strict = rule({ exclusions: EVERY_EXCLUSION });

    expect(decide(RECORDED_PRINTINGS[name], strict)).toBe(expected);
  });

  // Requirement 2.3: every printing of The One Ring is a Universes Beyond one.
  it("give way when nothing else is printed, and say which one the printing breaks", () => {
    const cheapest = rule({
      order: { kind: "cheapest" },
      exclusions: EVERY_EXCLUSION,
    });

    expect(
      choosePrinting(
        { owned: [], printings: RECORDED_PRINTINGS["The One Ring"] },
        cheapest
      )
    ).toEqual({
      kind: "chosen",
      source: "fallback",
      printing: printing("The One Ring", "ltr 451"),
      brokenExclusions: ["universesBeyond", "promo"],
    });
  });
});

describe("a printing that exists only in a video game", () => {
  it.each([
    ["marked digital", { digital: true }],
    ["on no paper game", { games: ["arena", "mtgo"] }],
  ])("is never the rule's result when it is %s", (_how, facts) => {
    const digital = bare("digital", { released_at: "2026-01-01", ...facts });
    const paper = bare("paper", { released_at: "1994-01-01" });

    expect(decide([digital, paper])).toBe("rule paper");
    expect(decide([digital])).toBe("none");
  });

  it("is not taken from the player's collection either", () => {
    const known = { owned: [printing("Dark Ritual", "j21 783")] };

    expect(
      decide(
        RECORDED_PRINTINGS["Dark Ritual"],
        rule({ ownedFirst: true }),
        known
      )
    ).toBe("rule slz 38");
  });

  it("leaves no decision for a card without any printing", () => {
    expect(decide([])).toBe("none");
  });
});

describe("a printing without a price", () => {
  const cheapest = rule({ order: { kind: "cheapest" } });

  it.each([
    ["no price in dollars", { usd: null, eur: "0.05" }],
    ["a foil price only", { usd: null, usd_foil: "0.10" }],
    ["no prices at all", undefined],
  ])("is never the cheapest: %s", (_what, prices) => {
    const unpriced = bare("unpriced", { prices, released_at: "2026-01-01" });

    expect(
      decide([unpriced, bare("dear", { prices: { usd: "99.00" } })], cheapest)
    ).toBe("rule dear");
  });

  it("is still given when the card has no priced one, the newest first", () => {
    const old = bare("old", { released_at: "1994-01-01" });
    const recent = bare("recent", { released_at: "2024-01-01" });

    expect(decide([old, recent], cheapest)).toBe("rule recent");
  });

  it("compares prices as numbers", () => {
    const ten = bare("ten", { prices: { usd: "10.00" } });
    const nine = bare("nine", { prices: { usd: "9.50" } });

    expect(decide([ten, nine], cheapest)).toBe("rule nine");
  });
});

describe("a tie", () => {
  const date = "2024-01-01";

  it.each<[string, PrintingFacts, PrintingFacts]>([
    [
      "the newest release",
      bare("first", { set: "zzz", released_at: "2024-01-02" }),
      bare("second", { set: "aaa", released_at: date }),
    ],
    [
      "the set code",
      bare("first", { set: "aaa", collector_number: "9", released_at: date }),
      bare("second", { set: "bbb", collector_number: "1", released_at: date }),
    ],
    [
      "the collector number, read as a number",
      bare("first", { set: "aaa", collector_number: "9" }),
      bare("second", { set: "aaa", collector_number: "10" }),
    ],
    [
      "the plain number before its variant",
      bare("first", { set: "aaa", collector_number: "196" }),
      bare("second", { set: "aaa", collector_number: "196★" }),
    ],
    [
      "English",
      bare("z-first", { set: "aaa", collector_number: "1", lang: "en" }),
      bare("a-second", { set: "aaa", collector_number: "1", lang: "de" }),
    ],
    [
      "a printing cached without its language, taken as English",
      bare("z-first", { set: "aaa", collector_number: "1" }),
      bare("a-second", { set: "aaa", collector_number: "1", lang: "de" }),
    ],
    ["the id", bare("a-first"), bare("b-second")],
  ])("goes to %s, whatever the order they come in", (_by, first, second) => {
    const everyTies = rule({ order: { kind: "frame", frame: "borderless" } });

    expect(decide([first, second], everyTies)).toBe(`rule ${first.id}`);
    expect(decide([second, first], everyTies)).toBe(`rule ${first.id}`);
  });
});

describe("an atypical printing, for bling and the default frame", () => {
  it.each<[string, Partial<PrintingFacts>]>([
    ["borderless", { border_color: "borderless" }],
    ["full art", { full_art: true }],
    ["showcase", { frame_effects: ["legendary", "showcase"] }],
    ["extended art", { frame_effects: ["extendedart"] }],
    ["inverted", { frame_effects: ["inverted"] }],
    ["future frame", { frame: "future" }],
    ["booster fun", { promo_types: ["boosterfun"] }],
  ])("is a %s one", (_treatment, facts) => {
    const pair = [bare("a-plain"), bare("b-treated", facts)];

    expect(decide(pair, rule({ order: { kind: "bling" } }))).toBe(
      "rule b-treated"
    );
    const plainFrame = { kind: "frame", frame: "default" } as const;
    expect(decide(pair.toReversed(), rule({ order: plainFrame }))).toBe(
      "rule a-plain"
    );
  });

  // The frame effect says what the card is: Delver of Secrets is no treatment.
  it("is not an ordinary double-faced or legendary card", () => {
    const pair = [
      bare("a-ordinary"),
      bare("b-double-faced", { frame_effects: ["sunmoondfc", "legendary"] }),
    ];

    expect(decide(pair, rule({ order: { kind: "bling" } }))).toBe(
      "rule a-ordinary"
    );
  });
});

describe("a printing cached before the app read these facts", () => {
  it.each<PrintingRule["order"]>([
    { kind: "newest" },
    { kind: "oldest" },
    { kind: "cheapest" },
    { kind: "bling" },
    { kind: "frame", frame: "classic" },
    { kind: "frame", frame: "fullArt" },
  ])("goes after one whose facts answer %o", (order) => {
    const full = bare("z-known", {
      released_at: "2000-01-01",
      prices: { usd: "1.00" },
      frame: "1997",
      full_art: true,
    });

    expect(decide([bare("a-cached"), full], rule({ order }))).toBe(
      "rule z-known"
    );
  });

  it("is taken as a paper printing outside the exclusions, null facts included", () => {
    const cached = bare("cached", { frame_effects: null, promo_types: null });

    expect(decide([cached], rule({ exclusions: EVERY_EXCLUSION }))).toBe(
      "rule cached"
    );
  });
});
