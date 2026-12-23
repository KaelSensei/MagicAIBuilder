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

/** The query of each request, in order. */
let queries: string[] = [];

const server = setupMsw(
  http.get("*/cards/named", ({ request }) => {
    const params = new URL(request.url).searchParams;
    queries.push(params.toString());
    return HttpResponse.json(
      params.get("fuzzy") === "Aneau solaire" ? ANNEAU_SOLAIRE : SOL_RING
    );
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
});

describe("the card a misspelt name probably means", () => {
  it("is the one Scryfall's fuzzy match answers", async () => {
    expect(await findCloseCard("Sol Rinng", wanted())).toEqual(SOL_RING);
    expect(queries).toEqual(["fuzzy=Sol+Rinng"]);
  });

  it("is asked for by the front face of a double-faced name", async () => {
    await findCloseCard("Delvr of Secrets // Insectile Aberration", wanted());

    expect(queries).toEqual(["fuzzy=Delvr+of+Secrets"]);
  });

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
