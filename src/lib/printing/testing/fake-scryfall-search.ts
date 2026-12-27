/**
 * Scryfall's card search over a list of printings, for the tests of the printing
 * resolver (I-57 slice 3).
 *
 * It reads the searches the resolver writes, and no others: an exact name per
 * card, the filters of `rule-query.ts`, and the date or price a tie is looked up
 * by. A term it does not know throws, so a new filter cannot pass unread. Like
 * Scryfall, it breaks a tie its own way (the last printing of the list, here),
 * and answers one page of 175 cards.
 *
 * @module printing/testing/fake-scryfall-search
 */
import type {
  ScryfallCard,
  ScryfallSearchResponse,
} from "@/lib/scryfall/types";
import type { UpstreamResult } from "@/lib/scryfall/server-fetch";

/** Cards in one page of a search (https://scryfall.com/docs/api/cards/search, read 2026-11-11). */
const PAGE_SIZE = 175;

/** Scryfall refuses a longer query with a 400 (https://scryfall.com/docs/api/cards/search, read 2026-12-27). */
const MAX_QUERY_LENGTH = 1000;

/** "Your search may not contain more than twenty (20) nested conditions": its 400, met on 2026-12-27. */
const MAX_NESTED_CONDITIONS = 20;

const isRefused = (query: string) =>
  query.length > MAX_QUERY_LENGTH ||
  query.split("(").length - 1 > MAX_NESTED_CONDITIONS;

type Test = (card: ScryfallCard) => boolean;

/** The filters `rule-query.ts` writes, but the set codes and `prefer:`. */
const FILTERS: Readonly<Record<string, Test>> = {
  "game:paper": ({ games }) => games?.includes("paper") ?? true,
  "not:universesbeyond": ({ promo_types: types }) =>
    !(types ?? []).includes("universesbeyond"),
  "not:promo": ({ promo }) => promo !== true,
  "-st:memorabilia": ({ set_type: type }) => type !== "memorabilia",
  "is:old": ({ frame }) => frame === "1993" || frame === "1997",
  "is:full": ({ full_art: isFullArt }) => isFullArt === true,
  "border:borderless": ({ border_color: border }) => border === "borderless",
  "is:default": ({ border_color: border, full_art: isFullArt }) =>
    border !== "borderless" && isFullArt !== true,
};

function filterOf(term: string): Test {
  if (term.startsWith("-set:")) {
    const code = term.slice("-set:".length);
    return ({ set }) => set !== code;
  }
  const filter = FILTERS[term];
  if (!filter) throw new Error(`The fake search does not know "${term}"`);
  return filter;
}

const priceOf = ({ prices }: ScryfallCard) =>
  prices?.usd ? Number(prices.usd) : Number.POSITIVE_INFINITY;
const releaseOf = ({ released_at: date }: ScryfallCard) => date ?? "";

/** Whether `a` is shown rather than `b`, by each `prefer:`; an equal one is shown too. */
const PREFERENCES: Readonly<
  Record<string, (a: ScryfallCard, b: ScryfallCard) => boolean>
> = {
  "prefer:newest": (a, b) => releaseOf(a) >= releaseOf(b),
  "prefer:oldest": (a, b) => releaseOf(a) <= releaseOf(b),
  "prefer:usd-low": (a, b) => priceOf(a) <= priceOf(b),
};

/** What makes two printings one card, a reversible one ("A // A") included. */
const cardOf = ({ name }: ScryfallCard) => {
  const [front, back] = name.split(" // ");
  return front === back ? front : name;
};

/** Scryfall's exact name: the whole name, or either half's. */
const bears = ({ name }: ScryfallCard, asked: string) =>
  name === asked || name.split(" // ").includes(asked);

const namesIn = (text: string) =>
  [...text.matchAll(/!"([^"]+)"/g)].map((match) => match[1] ?? "");

function onePerCard(query: string, printings: readonly ScryfallCard[]) {
  const [, names = "", terms = ""] =
    /^(\([^)]*\)|!"[^"]+") (.*)$/.exec(query) ?? [];
  const words = terms.split(" ");
  const isShownBefore = PREFERENCES[words.at(-1) ?? ""];
  if (!isShownBefore) throw new Error(`No known prefer: in "${query}"`);
  const filters = words.slice(0, -1).map(filterOf);
  return namesIn(names).flatMap((name) => {
    const matching = printings.filter(
      (card) => bears(card, name) && filters.every((test) => test(card))
    );
    const byCard = new Map<string | undefined, ScryfallCard>();
    for (const card of matching) {
      const shown = byCard.get(cardOf(card));
      if (!shown || isShownBefore(card, shown)) byCard.set(cardOf(card), card);
    }
    return [...byCard.values()];
  });
}

/** The printings released on a date, or sold at a price: `date=2026-10-02 (!"A" or !"B") or usd=1.57 !"C"`. */
function tied(query: string, printings: readonly ScryfallCard[]) {
  const groups = [...query.matchAll(/(date|usd)=(\S+) (\([^)]*\)|!"[^"]+")/g)];
  if (groups.length === 0) throw new Error(`No tie in "${query}"`);
  return groups.flatMap(([, field, value, names = ""]) =>
    printings.filter(
      (card) =>
        namesIn(names).some((name) => bears(card, name)) &&
        (field === "date" ? card.released_at : card.prices?.usd) === value
    )
  );
}

/** The fake, and every search it was sent. */
export interface FakeScryfallSearch {
  readonly search: (
    query: string
  ) => Promise<UpstreamResult<ScryfallSearchResponse>>;
  readonly queries: readonly string[];
}

/**
 * @param printings - every printing Scryfall knows
 * @param failure - what the nth search answers instead, from 1; undefined to answer
 */
export function fakeScryfallSearch(
  printings: readonly ScryfallCard[],
  failure: (
    nth: number,
    query: string
  ) => UpstreamResult<never> | undefined = () => undefined
): FakeScryfallSearch {
  const queries: string[] = [];
  return {
    queries,
    search: async (query) => {
      queries.push(query);
      const failed = failure(queries.length, query);
      if (failed) return failed;
      if (isRefused(query)) return { kind: "failed", status: 400 };
      const matching = query.includes("unique:prints")
        ? tied(query, printings)
        : onePerCard(query, printings);
      return {
        kind: "found",
        data: {
          object: "list",
          total_cards: matching.length,
          has_more: matching.length > PAGE_SIZE,
          data: matching.slice(0, PAGE_SIZE),
        },
      };
    },
  };
}
