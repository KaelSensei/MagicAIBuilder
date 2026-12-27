// @vitest-environment node
/**
 * The printing each card enters a deck in, asked of Scryfall in batches (I-57
 * slice 3, requirements 2.3, 2.5 and 3.6).
 *
 * Sociable: the rule compiler, the chooser and the cache are the real ones. Only
 * Scryfall is a fake, a search over printings recorded from its API.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { inMemoryCardCache } from "@/test/in-memory-shared-cache";
import { choosePrinting } from "./choose-printing";
import type {
  PrintingExclusion,
  PrintingOrder,
  PrintingRule,
} from "./printing-rule";
import {
  MAX_SEARCHES,
  resolvePrintings,
  type PrintingResolution,
} from "./resolve-printings";
import { fakeScryfallSearch } from "./testing/fake-scryfall-search";
import { RECORDED_PRINTINGS } from "./testing/recorded-printings";

const NOW = new Date("2026-12-27T12:00:00.000Z");
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const EXCLUSIONS: readonly PrintingExclusion[] = [
  "universesBeyond",
  "secretLair",
  "theList",
  "promo",
];

function ruleOf(
  order: PrintingOrder["kind"] | PrintingOrder,
  exclusions: readonly PrintingExclusion[] = []
): PrintingRule {
  return {
    order: orderOf(order),
    exclusions: new Set(exclusions),
    ownedFirst: false,
  };
}

function orderOf(order: PrintingOrder["kind"] | PrintingOrder): PrintingOrder {
  if (typeof order === "object") return order;
  return order === "frame"
    ? { kind: "frame", frame: "default" }
    : { kind: order };
}

function card(
  name: string,
  id: string,
  facts: Partial<ScryfallCard> = {}
): ScryfallCard {
  return { id, name, cmc: 0, type_line: "", color_identity: [], ...facts };
}

const RECORDED: readonly ScryfallCard[] = Object.entries(
  RECORDED_PRINTINGS
).flatMap(([name, printings]) =>
  printings.map((printing) => card(name, printing.id, printing))
);
const NAMES = Object.keys(RECORDED_PRINTINGS);

/** A resolver on the recorded printings, with its own empty cache. */
function setUp(
  scryfall = fakeScryfallSearch(RECORDED),
  cache = inMemoryCardCache()
) {
  let now = NOW;
  return {
    scryfall,
    cache,
    pass: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
    resolve: (names: readonly string[], rule: PrintingRule) =>
      resolvePrintings(names, rule, {
        search: scryfall.search,
        cache: cache.cache,
        now: () => now,
      }),
  };
}

/** "<reason> <printing>", "none" or "unavailable". */
function told(resolution: PrintingResolution | undefined): string {
  if (resolution === undefined) return "missing";
  return resolution.kind === "chosen"
    ? `${resolution.source} ${resolution.printing.id}`
    : resolution.kind;
}

/** What each name came to, by name. */
const toldByName = (
  resolutions: ReadonlyMap<string, PrintingResolution>
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    [...resolutions].map(([name, resolution]) => [name, told(resolution)])
  );

afterEach(() => vi.restoreAllMocks());

describe("the printing of each card", () => {
  it.each<[string, PrintingRule]>([
    ["newest", ruleOf("newest")],
    ["newest, nothing excluded left in", ruleOf("newest", EXCLUSIONS)],
    ["oldest", ruleOf("oldest")],
    ["oldest, with exclusions", ruleOf("oldest", EXCLUSIONS)],
    ["cheapest", ruleOf("cheapest")],
    ["cheapest, no Universes Beyond", ruleOf("cheapest", ["universesBeyond"])],
    ["classic frame", ruleOf({ kind: "frame", frame: "classic" })],
    ["borderless", ruleOf({ kind: "frame", frame: "borderless" })],
    ["full art", ruleOf({ kind: "frame", frame: "fullArt" }, ["secretLair"])],
  ])(
    "is the one the chooser takes among all of them: %s",
    async (_label, rule) => {
      const resolutions = await setUp().resolve(NAMES, rule);

      const amongAll = Object.fromEntries(
        NAMES.map((name) => [
          name,
          told(
            choosePrinting(
              {
                owned: [],
                printings: RECORDED.filter(
                  (printing) => printing.name === name
                ),
              },
              rule
            )
          ),
        ])
      );
      expect(toldByName(resolutions)).toEqual(amongAll);
    }
  );

  it("breaks a tie by the set code, where Scryfall shows another printing", async () => {
    const { resolve, scryfall } = setUp();

    const resolutions = await resolve(
      ["Sol Ring"],
      ruleOf("newest", EXCLUSIONS)
    );

    expect(told(resolutions.get("Sol Ring"))).toBe("rule fdc 286");
    expect(scryfall.queries.at(-1)).toBe(
      'date=2026-10-02 !"Sol Ring" unique:prints'
    );
  });

  it("breaks a tie of price by the newest release", async () => {
    const at = (id: string, date: string) =>
      card("Sol Ring", id, { released_at: date, prices: { usd: "1.26" } });
    const { resolve, scryfall } = setUp(
      fakeScryfallSearch([at("new 1", "2025-01-01"), at("old 1", "2015-01-01")])
    );

    const resolutions = await resolve(["Sol Ring"], ruleOf("cheapest"));

    expect(told(resolutions.get("Sol Ring"))).toBe("rule new 1");
    expect(scryfall.queries.at(-1)).toBe('usd=1.26 !"Sol Ring" unique:prints');
  });

  it("breaks a tie with a reversible printing, which names the card twice", async () => {
    const released = { released_at: "2022-04-22" };
    const { resolve } = setUp(
      fakeScryfallSearch([
        card("Propaganda // Propaganda", "aaa 1", { ...released, set: "aaa" }),
        card("Propaganda", "bbb 1", { ...released, set: "bbb" }),
      ])
    );

    const resolutions = await resolve(["Propaganda"], ruleOf("newest"));

    expect(told(resolutions.get("Propaganda"))).toBe("rule aaa 1");
  });

  it("names the exclusions a card with no other printing breaks", async () => {
    const resolutions = await setUp().resolve(
      ["The One Ring"],
      ruleOf("newest", EXCLUSIONS)
    );

    expect(resolutions.get("The One Ring")).toMatchObject({
      kind: "chosen",
      source: "fallback",
      brokenExclusions: ["universesBeyond"],
    });
  });

  it("is none for a name Scryfall does not have, and the others are still found", async () => {
    const resolutions = await setUp().resolve(
      ["Not a Card", "Lotus Petal"],
      ruleOf("oldest")
    );

    expect(toldByName(resolutions)).toEqual({
      "Not a Card": "none",
      "Lotus Petal": "rule tmp 294",
    });
  });

  // `!"Lightning Bolt"` answers "Emeritus of Conflict // Lightning Bolt" too
  // (checked on api.scryfall.com, 2026-12-27).
  it("is never another card's that bears the name on its back", async () => {
    const scryfall = fakeScryfallSearch([
      card("Lightning Bolt", "lea 161", { released_at: "1993-08-05" }),
      card("Emeritus of Conflict // Lightning Bolt", "sos 113", {
        released_at: "2026-04-24",
      }),
    ]);

    const resolutions = await setUp(scryfall).resolve(
      ["Lightning Bolt"],
      ruleOf("newest")
    );

    expect(toldByName(resolutions)).toEqual({
      "Lightning Bolt": "rule lea 161",
    });
  });

  it("is found for a double-faced card by its whole name or its front, and for a reversible one", async () => {
    const scryfall = fakeScryfallSearch([
      card("Fire // Ice", "dmr 215", { released_at: "2023-01-13" }),
      card("Propaganda", "tmp 80", { released_at: "1997-10-14" }),
      card("Propaganda // Propaganda", "sld 381", {
        released_at: "2022-04-22",
        layout: "reversible_card",
      }),
    ]);

    const resolutions = await setUp(scryfall).resolve(
      ["Fire // Ice", "Fire", "Propaganda"],
      ruleOf("newest")
    );

    expect(toldByName(resolutions)).toEqual({
      "Fire // Ice": "rule dmr 215",
      Fire: "rule dmr 215",
      Propaganda: "rule sld 381",
    });
  });

  it("needs no tie lookup when the printing has no date", async () => {
    const { resolve, scryfall, cache } = setUp(
      fakeScryfallSearch([card("Sol Ring", "x 1")])
    );

    const resolutions = await resolve(["Sol Ring"], ruleOf("newest"));

    expect(told(resolutions.get("Sol Ring"))).toBe("rule x 1");
    expect(scryfall.queries).toHaveLength(1);
    expect(cache.rows.size).toBe(1);
  });

  it("asks nothing for no names", async () => {
    const { resolve, scryfall } = setUp();

    expect((await resolve([], ruleOf("newest"))).size).toBe(0);
    expect(scryfall.queries).toEqual([]);
  });
});

/**
 * 100 cards on twenty release dates, each at its own price, one in ten only in
 * Universes Beyond. The names have 16 characters: the precon lists in
 * `src/lib/precon` average 15 to 17.
 */
const HUNDRED: readonly ScryfallCard[] = Array.from({ length: 100 }, (_, n) =>
  card(`Card of Deck ${String(n).padStart(3, "0")}`, `aaa ${n}`, {
    set: "aaa",
    collector_number: String(n),
    released_at: `2024-${String((n % 4) + 1).padStart(2, "0")}-${String((n % 10) + 10)}`,
    prices: { usd: `${n}.25` },
    promo_types: n % 10 === 0 ? ["universesbeyond"] : [],
  })
);
const HUNDRED_NAMES = HUNDRED.map(({ name }) => name);

describe("the searches of a 100-card list", () => {
  it.each<[string, PrintingRule]>([
    ["newest, every exclusion", ruleOf("newest", EXCLUSIONS)],
    ["cheapest, every exclusion", ruleOf("cheapest", EXCLUSIONS)],
    ["newest", ruleOf("newest")],
  ])(
    "are at most 8, fallbacks and ties included, and none is one Scryfall refuses: %s",
    async (_label, rule) => {
      const { resolve, scryfall, cache } = setUp(fakeScryfallSearch(HUNDRED));

      const resolutions = await resolve(HUNDRED_NAMES, rule);

      expect(
        [...resolutions.values()].every(({ kind }) => kind === "chosen")
      ).toBe(true);
      expect(scryfall.queries.length).toBeLessThanOrEqual(8);
      // Only a printing whose ties were read is kept: Scryfall refused no search
      // for its length or its nested conditions.
      expect(cache.rows.size).toBe(100);
    }
  );

  it("stop at the budget: the cards left over are unavailable, not missing from Scryfall", async () => {
    const thousand = Array.from({ length: 1000 }, (_, n) => `Unknown ${n}`);
    const { resolve, scryfall } = setUp();

    const resolutions = await resolve(thousand, ruleOf("newest"));

    expect(scryfall.queries).toHaveLength(MAX_SEARCHES);
    expect(told(resolutions.get("Unknown 0"))).toBe("none");
    expect(told(resolutions.get("Unknown 999"))).toBe("unavailable");
  });

  it("ask for a name once, however often it is listed", async () => {
    const { resolve, scryfall } = setUp();

    await resolve(["Sol Ring", "Sol Ring"], ruleOf("newest"));

    expect(scryfall.queries[0]).toBe('!"Sol Ring" game:paper prefer:newest');
  });
});

describe("the cache", () => {
  it("answers the same card and rule again without a search, for one day", async () => {
    const { resolve, scryfall, pass } = setUp();
    const rule = ruleOf("newest", EXCLUSIONS);
    const first = await resolve(["The One Ring", "Sol Ring"], rule);
    const asked = scryfall.queries.length;

    pass(ONE_DAY_MS);
    const again = await resolve(["Sol Ring", "The One Ring"], rule);

    expect(scryfall.queries).toHaveLength(asked);
    expect(toldByName(again)).toEqual(toldByName(first));

    pass(1);
    await resolve(["Sol Ring"], rule);
    expect(scryfall.queries.length).toBeGreaterThan(asked);
  });

  it("keeps each rule's answer apart, whatever the order of its exclusions", async () => {
    const { resolve, scryfall } = setUp();
    await resolve(["Sol Ring"], ruleOf("newest", EXCLUSIONS));
    const asked = scryfall.queries.length;

    await resolve(["Sol Ring"], ruleOf("newest", EXCLUSIONS.toReversed()));
    expect(scryfall.queries).toHaveLength(asked);

    await resolve(["Sol Ring"], ruleOf("newest"));
    const oldest = await resolve(["Sol Ring"], ruleOf("oldest"));
    expect(told(oldest.get("Sol Ring"))).toBe("rule lea 269");
  });

  it("asks only for the cards it does not hold", async () => {
    const { resolve, scryfall } = setUp();
    await resolve(["Sol Ring"], ruleOf("oldest"));

    await resolve(["Sol Ring", "Lotus Petal"], ruleOf("oldest"));

    expect(scryfall.queries.slice(2).join(" ")).not.toContain("Sol Ring");
  });

  it("does not keep a name Scryfall does not have: a caller could fill it with them", async () => {
    const { resolve, cache } = setUp();

    await resolve(["Not a Card"], ruleOf("newest"));

    expect(cache.rows.size).toBe(0);
  });

  it("does not keep a printing whose ties were not looked up", async () => {
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    const failsAtTies = fakeScryfallSearch(RECORDED, (_nth, query) =>
      query.includes("unique:prints")
        ? { kind: "failed", status: 503 }
        : undefined
    );
    const { resolve, cache } = setUp(failsAtTies);

    const resolutions = await resolve(["Sol Ring"], ruleOf("oldest"));

    expect(told(resolutions.get("Sol Ring"))).toBe("rule lea 269");
    expect(cache.rows.size).toBe(0);
  });

  it("does not keep a printing whose ties filled more than one page", async () => {
    const reprints = Array.from({ length: 200 }, (_, n) =>
      card("Forest", `aaa ${n}`, {
        set: "aaa",
        collector_number: String(n),
        released_at: "2024-01-01",
      })
    );
    const { resolve, cache } = setUp(fakeScryfallSearch(reprints));

    const resolutions = await resolve(["Forest"], ruleOf("newest"));

    expect(told(resolutions.get("Forest"))).toBe("rule aaa 0");
    expect(cache.rows.size).toBe(0);
  });
});

describe("when Scryfall fails", () => {
  it.each([null, 429, 503])(
    "is unavailable for every card, after one search and not eight (%s)",
    async (status) => {
      const warned = vi
        .spyOn(logger, "warn")
        .mockImplementation(() => undefined);
      const { resolve, scryfall } = setUp(
        fakeScryfallSearch(HUNDRED, () => ({ kind: "failed", status }))
      );

      const resolutions = await resolve(HUNDRED_NAMES, ruleOf("newest"));

      expect(new Set([...resolutions.values()].map(told))).toEqual(
        new Set(["unavailable"])
      );
      expect(scryfall.queries).toHaveLength(1);
      expect(warned).toHaveBeenCalledTimes(1);
    }
  );

  it("sends nothing more during a 429 block, and does not log it again", async () => {
    const warned = vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    const { resolve, scryfall } = setUp(
      fakeScryfallSearch(HUNDRED, () => ({ kind: "blocked" }))
    );

    await resolve(HUNDRED_NAMES, ruleOf("newest"));

    expect(scryfall.queries).toHaveLength(1);
    expect(warned).not.toHaveBeenCalled();
  });

  it("keeps the cards already found, and never calls a rule's card a fallback", async () => {
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    const { resolve } = setUp(
      fakeScryfallSearch(HUNDRED, (nth) =>
        nth === 2 ? { kind: "failed", status: 500 } : undefined
      )
    );

    const resolutions = await resolve(
      HUNDRED_NAMES,
      ruleOf("newest", EXCLUSIONS)
    );

    expect(told(resolutions.get(HUNDRED_NAMES[1] ?? ""))).toBe("rule aaa 1");
    // Its search was answered, but not the one that ignores the exclusions.
    expect(told(resolutions.get(HUNDRED_NAMES[0] ?? ""))).toBe("unavailable");
    expect(told(resolutions.get(HUNDRED_NAMES[99] ?? ""))).toBe("unavailable");
  });

  it("goes on after a search Scryfall refuses as written", async () => {
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    const { resolve } = setUp(
      fakeScryfallSearch(HUNDRED, (nth) =>
        nth === 1 ? { kind: "failed", status: 400 } : undefined
      )
    );

    const resolutions = await resolve(HUNDRED_NAMES, ruleOf("newest"));

    expect(told(resolutions.get(HUNDRED_NAMES[0] ?? ""))).toBe("unavailable");
    expect(told(resolutions.get(HUNDRED_NAMES[99] ?? ""))).toBe("rule aaa 99");
  });

  it("cannot ask for a name that holds both kinds of quote, and says so", async () => {
    const { resolve, scryfall } = setUp();
    const name = `The "Best" Player's Card`;

    const resolutions = await resolve([name], ruleOf("newest"));

    expect(told(resolutions.get(name))).toBe("unavailable");
    expect(scryfall.queries).toEqual([]);
  });
});
