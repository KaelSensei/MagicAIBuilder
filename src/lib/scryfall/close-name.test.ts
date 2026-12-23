/**
 * Scryfall's fuzzy name lookup, replaced at the HTTP boundary by MSW with the answers the live
 * endpoint gave on 2026-12-23; the request queue is the real one.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { findCloseCard } from "./close-name";

const SOL_RING = aScryfallCard({ id: "msc-210", name: "Sol Ring", lang: "en" });
const ANNEAU_SOLAIRE = aScryfallCard({
  id: "trc-499",
  name: "Sol Ring",
  printed_name: "Anneau solaire",
  lang: "fr",
});

/** What `fuzzy=Sol Rng` answers, through its Portuguese name. */
const OATHSWORN_GIANT = aScryfallCard({
  id: "ori-29",
  name: "Oathsworn Giant",
  printed_name: "Soldado Jurado",
  lang: "pt",
});

/** The query of each request, in order. */
let queries: string[] = [];

/** The names Scryfall completes a word to; the test sets those it needs. */
let completions: string[] = [];

const server = setupMsw(
  http.get("*/cards/autocomplete", ({ request }) => {
    queries.push(new URL(request.url).searchParams.toString());
    return HttpResponse.json({
      object: "catalog",
      total_values: completions.length,
      data: completions,
    });
  }),
  http.get("*/cards/named", ({ request }) => {
    const params = new URL(request.url).searchParams;
    queries.push(params.toString());
    if (params.get("fuzzy") === "Aneau solaire") {
      return HttpResponse.json(ANNEAU_SOLAIRE);
    }
    if (params.get("fuzzy") === "Sol Rng") {
      return HttpResponse.json(OATHSWORN_GIANT);
    }
    return HttpResponse.json(SOL_RING);
  })
);

/** Answers every lookup with `status`. */
function refuseWith(status: number): void {
  server.use(
    http.get("*/cards/named", () =>
      HttpResponse.json({ object: "error", status }, { status })
    )
  );
}

const wanted = () => new AbortController().signal;

beforeEach(() => {
  queries = [];
  completions = [];
});

describe("the card a misspelt name probably means", () => {
  it("is the one Scryfall's fuzzy match answers", async () => {
    expect(await findCloseCard("Sol Rinng", wanted())).toEqual(SOL_RING);
    expect(queries).toEqual(["fuzzy=Sol+Rinng"]);
  });

  it("is asked for by the front face of a double-faced name", async () => {
    await findCloseCard("Sol Rinng // Insectile Aberration", wanted());

    expect(queries).toEqual(["fuzzy=Sol+Rinng"]);
  });

  it("is the closest name its first word completes to when the fuzzy match is another card", async () => {
    completions = ["Soliton", "Sol Ring", "Sol Grail", "Sol Ring // Sol Ring"];

    expect(await findCloseCard("Sol Rng", wanted())).toEqual(SOL_RING);
    expect(queries).toEqual(["fuzzy=Sol+Rng", "q=Sol", "exact=Sol+Ring"]);
  });

  it("is looked for the same way when Scryfall has no fuzzy match, by a first word without its comma", async () => {
    server.use(
      http.get("*/cards/named", ({ request }) => {
        const params = new URL(request.url).searchParams;
        queries.push(params.toString());
        return params.has("exact")
          ? HttpResponse.json(SOL_RING)
          : HttpResponse.json({ object: "error" }, { status: 404 });
      })
    );
    completions = ["Sol Ring"];

    expect(await findCloseCard("Sol, Rng", wanted())).toEqual(SOL_RING);
    expect(queries).toEqual(["fuzzy=Sol%2C+Rng", "q=Sol", "exact=Sol+Ring"]);
  });

  it("is none when the fuzzy match is another card and no name is close", async () => {
    completions = ["Soliton", "Sol Grail"];

    expect(await findCloseCard("Sol Rng", wanted())).toBeNull();
    expect(queries).toEqual(["fuzzy=Sol+Rng", "q=Sol"]);
  });

  it.each([{ object: "error" }, { object: "catalog", data: [1, null] }])(
    "is none when the completion answers no names: %j",
    async (body) => {
      server.use(
        http.get("*/cards/autocomplete", () => HttpResponse.json(body))
      );

      expect(await findCloseCard("Sol Rng", wanted())).toBeNull();
    }
  );

  it("comes in the printing its English name finds when the match is in another language", async () => {
    expect(await findCloseCard("Aneau solaire", wanted())).toEqual(SOL_RING);
    expect(queries).toEqual(["fuzzy=Aneau+solaire", "exact=Sol+Ring"]);
  });

  it("is none for an unknown or an ambiguous name", async () => {
    refuseWith(404);

    expect(await findCloseCard("Bolt", wanted())).toBeNull();
  });

  it("is none when the answer is no card", async () => {
    server.use(
      http.get("*/cards/named", () => HttpResponse.json({ object: "list" }))
    );

    expect(await findCloseCard("Sol Rinng", wanted())).toBeNull();
  });

  it("is not guessed when Scryfall fails", async () => {
    refuseWith(503);

    await expect(findCloseCard("Sol Rinng", wanted())).rejects.toMatchObject({
      status: 503,
    });
  });

  it("is never asked for once the lookup is given up", async () => {
    await expect(
      findCloseCard("Sol Rinng", AbortSignal.abort())
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(queries).toEqual([]);
  });
});
