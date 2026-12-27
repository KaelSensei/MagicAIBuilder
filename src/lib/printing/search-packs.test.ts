// @vitest-environment node
/**
 * The searches as they are written (I-57 requirement 3.6), at Scryfall's two
 * limits: 1,000 characters and twenty nested conditions.
 */
import { describe, expect, it } from "vitest";
import { cardSearches, tieSearches, type NamedTerm } from "./search-packs";

const card = (name: string): NamedTerm => ({ name, term: `!"${name}"` });
const tie = (name: string, shared: string) => ({ ...card(name), shared });
const namesOf = (search: { readonly cards: readonly NamedTerm[] }) =>
  search.cards.map(({ name }) => name);

describe("the searches for one printing of each card", () => {
  it("join the names, a lone one without parentheses", () => {
    expect(cardSearches([card("A"), card("B")], "game:paper")).toMatchObject([
      { query: '(!"A" or !"B") game:paper' },
    ]);
    expect(cardSearches([card("A")], "game:paper")).toMatchObject([
      { query: '!"A" game:paper' },
    ]);
    expect(cardSearches([], "game:paper")).toEqual([]);
  });

  it("hold up to 1,000 characters, and start another one at 1,001", () => {
    // (!"A" or !"BBB…") f: seventeen characters around the second name.
    const longest = "B".repeat(1000 - '(!"A" or !"") f'.length);

    const [full, ...none] = cardSearches([card("A"), card(longest)], "f");
    expect(full?.query).toHaveLength(1000);
    expect(none).toEqual([]);

    const split = cardSearches([card("A"), card(`${longest}B`)], "f");
    expect(split.map(namesOf)).toEqual([["A"], [`${longest}B`]]);
  });
});

describe("the searches for tied printings", () => {
  it("ask together for the cards that share a date or a price, wherever they stand", () => {
    const searches = tieSearches([
      tie("A", "date=2026-10-02"),
      tie("C", "date=1997-10-14"),
      tie("B", "date=2026-10-02"),
      tie("D", "usd=1.57"),
    ]);

    expect(searches.map(({ query }) => query)).toEqual([
      'date=1997-10-14 !"C" or date=2026-10-02 (!"A" or !"B") or usd=1.57 !"D" unique:prints',
    ]);
    expect(searches.flatMap(namesOf)).toEqual(["C", "A", "B", "D"]);
  });

  it("nest twenty conditions and no more", () => {
    const pairs = (count: number) =>
      Array.from({ length: count }, (_, n) => `usd=${n + 10}`).flatMap(
        (shared) => [tie(`A${shared}`, shared), tie(`B${shared}`, shared)]
      );
    const nested = (query: string) => query.split("(").length - 1;

    expect(tieSearches(pairs(20)).map(({ query }) => nested(query))).toEqual([
      20,
    ]);
    // The twenty-first pair is cut in two: its first card needs no parentheses.
    expect(tieSearches(pairs(21)).map(({ query }) => nested(query))).toEqual([
      20, 0,
    ]);
  });
});
