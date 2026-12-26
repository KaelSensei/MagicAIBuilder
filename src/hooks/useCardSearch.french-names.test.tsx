/**
 * A card searched by its French name (I-11), in the builder's search panel and in quick add, which
 * both read their cards through `useCardSearch`.
 *
 * Sociable: the hook, the query builders, the Scryfall client and its queue run for real. MSW
 * stands in for the shared search cache, which misses, and for api.scryfall.com, with the answers
 * recorded on the live endpoint on 2026-12-26.
 */
import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { __resetRateLimiter } from "@/lib/scryfall/client";
import {
  buildCommanderSearchQuery,
  buildSearchQuery,
} from "@/lib/scryfall/search";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { planQuickAddQuery } from "@/lib/search/quick-add-query";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { TestLocale } from "@/test/intl-catalogs";
import { setupMsw } from "@/test/msw";
import { renderHookWithProviders } from "@/test/render";
import { useCardSearch } from "./useCardSearch";

const SCRYFALL_SEARCH = "https://api.scryfall.com/cards/search";

interface Sent {
  readonly query: string;
  readonly multilingual: boolean;
}

/** Every search Scryfall received, in order. */
let sent: Sent[] = [];

const server = setupMsw(
  http.get("*/api/cache/search", () => HttpResponse.json({ hit: false }))
);

/** Scryfall answers the searches in turn, and any further one with nothing. */
function scryfallAnswers(...pages: readonly (readonly ScryfallCard[])[]): void {
  server.use(
    http.get(SCRYFALL_SEARCH, ({ request }) => {
      const params = new URL(request.url).searchParams;
      const data = pages[sent.length] ?? [];
      sent.push({
        query: params.get("q") ?? "",
        multilingual: params.get("include_multilingual") === "true",
      });
      return data.length > 0
        ? HttpResponse.json({
            object: "list",
            total_cards: data.length,
            has_more: false,
            data,
          })
        : HttpResponse.json({ status: 404 }, { status: 404 });
    })
  );
}

const FRENCH_ELVES = aScryfallCard({
  id: "fdn-227-fr",
  name: "Llanowar Elves",
  lang: "fr",
  printed_name: "Elfes de Llanowar",
});
const ELVES = aScryfallCard({ id: "fdn-227", name: "Llanowar Elves" });

async function found(query: string, locale: TestLocale = "fr") {
  const { result } = renderHookWithProviders(() => useCardSearch(query), {
    locale,
  });
  await waitFor(() => expect(result.current.isSuccess).toBe(true), {
    timeout: 5000,
  });
  return result.current.data;
}

beforeEach(() => {
  __resetRateLimiter();
  sent = [];
});

describe("useCardSearch with a French name", () => {
  it("finds the card, in the printing its English name finds, under the same filters", async () => {
    scryfallAnswers([], [FRENCH_ELVES], [ELVES]);

    const page = await found(
      buildSearchQuery("elfes de llan", { colors: ["G"], priceMax: 5 })
    );

    expect(page?.data.map((card) => card.id)).toEqual(["fdn-227"]);
    expect(sent).toEqual([
      {
        query: "name:/elfes de llan/ id<=G usd<=5 legal:commander",
        multilingual: false,
      },
      // A French printing seldom has a price in dollars: the last search applies that filter.
      {
        query: "lang:fr unique:cards elfes de llan id<=G legal:commander",
        multilingual: true,
      },
      {
        query: '(!"Llanowar Elves") id<=G usd<=5 legal:commander',
        multilingual: false,
      },
    ]);
  });

  it("finds it from quick add's line, whatever its punctuation", async () => {
    scryfallAnswers([], [FRENCH_ELVES], [ELVES]);
    const plan = planQuickAddQuery({
      text: "Chemin vers l’exil (or) / Glace",
      reading: "name",
      scope: { legality: "commander", identityClause: "id<=WU" },
    });
    if (plan.kind !== "name") throw new Error("the line is a name");

    await found(plan.query);

    // "or" is an operator of Scryfall's syntax, not a word to look for.
    expect(sent[1].query).toBe(
      "lang:fr unique:cards Chemin vers l exil Glace legal:commander id<=WU"
    );
  });

  it("finds a commander", async () => {
    scryfallAnswers([], [FRENCH_ELVES], [ELVES]);

    const page = await found(buildCommanderSearchQuery("invocateur du ciel"));

    expect(page?.data).toHaveLength(1);
    expect(sent[1].query).toBe(
      "lang:fr unique:cards is:commander invocateur du ciel"
    );
  });

  it("keeps the order of the French answer and leaves out a card that bears the name on its back", async () => {
    scryfallAnswers(
      [],
      [
        aScryfallCard({ id: "b-fr", name: "Swords to Plowshares", lang: "fr" }),
        aScryfallCard({ id: "a-fr", name: "Path to Exile", lang: "fr" }),
      ],
      [
        aScryfallCard({ id: "a", name: "Path to Exile" }),
        aScryfallCard({
          id: "c",
          name: "Emeritus of Truce // Swords to Plowshares",
        }),
        aScryfallCard({ id: "b", name: "Swords to Plowshares" }),
      ]
    );

    const page = await found(buildSearchQuery("pays"));

    expect(page?.data.map((card) => card.id)).toEqual(["b", "a"]);
    expect(page?.total_cards).toBe(2);
  });

  it("says no card matches when neither language knows the name", async () => {
    scryfallAnswers();

    const page = await found(buildSearchQuery("zzyzx"));

    expect(page?.data).toEqual([]);
    expect(sent).toHaveLength(2);
  });
});

describe("useCardSearch: what a French name costs the others", () => {
  it.each([
    [
      "an English name that finds a card",
      buildSearchQuery("llanowar"),
      "fr",
      [ELVES],
    ],
    ["any name on the English site", buildSearchQuery("elfes"), "en", []],
    [
      "a search without a name",
      buildSearchQuery("", { colors: ["G"] }),
      "fr",
      [],
    ],
    [
      "the player's own syntax",
      buildSearchQuery("t:elf name:/zz/ lang:de"),
      "fr",
      [],
    ],
  ] as const)(
    "sends one search for %s",
    async (_what, query, locale, cards) => {
      scryfallAnswers(cards);

      await found(query, locale);

      expect(sent).toEqual([{ query, multilingual: false }]);
    }
  );

  it("does not search in French a line still being typed", async () => {
    scryfallAnswers();
    let text = "elfes d";
    const { result, rerender } = renderHookWithProviders(
      () => useCardSearch(buildSearchQuery(text)),
      { locale: "fr" }
    );
    await waitFor(() => expect(sent).toHaveLength(1));

    text = "elfes de";
    rerender();
    await waitFor(() => expect(result.current.isSuccess).toBe(true), {
      timeout: 5000,
    });

    expect(sent.map(({ query }) => query)).toEqual([
      "name:/elfes d/ legal:commander",
      "name:/elfes de/ legal:commander",
      "lang:fr unique:cards elfes de legal:commander",
    ]);
  });
});
