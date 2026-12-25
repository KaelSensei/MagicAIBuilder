// @vitest-environment node
/**
 * The Game Changers the server puts in the page: read through the shared
 * search cache, in the reader's language, reduced to what the page draws. The
 * cache table is the in-memory one and `fetch` stands for api.scryfall.com, so
 * the real read-through, merge and queue run.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { scryfallCacheDb } from "@/test/scryfall-cache-db-fake";

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { scryfallCacheDb: db } = await import("@/test/scryfall-cache-db-fake");
  return stubPrisma(await importOriginal(), db.prisma);
});

import { loadServedGameChangers } from "./served-game-changers";

const IMAGES = {
  thumb: "https://cards.scryfall.io/thumb/rift.webp",
  grid: "https://cards.scryfall.io/grid/rift.webp",
  display: "https://cards.scryfall.io/display/rift.webp",
};

const RIFT = aScryfallCard({
  id: "00000000-0000-4000-8000-000000000001",
  name: "Cyclonic Rift",
  type_line: "Instant",
  oracle_text: "Return target nonland permanent you don't control.",
  legalities: { commander: "legal" },
  image_uris: { ...IMAGES, png: "https://cards.scryfall.io/png/rift.png" },
});
const RHYSTIC = aScryfallCard({
  id: "00000000-0000-4000-8000-000000000002",
  name: "Rhystic Study",
});
const FAILLE = aScryfallCard({
  id: "00000000-0000-4000-8000-000000000003",
  name: "Cyclonic Rift",
  printed_name: "Faille cyclonique",
  lang: "fr",
});

/** What Scryfall answers for each `q` and page; anything else is a 500. */
let answers: Map<string, { cards: readonly ScryfallCard[]; more?: boolean }>;

const fetchMock = vi.fn<typeof fetch>(async (input) => {
  const { searchParams } = new URL(
    input instanceof Request ? input.url : input
  );
  const answer = answers.get(
    `${searchParams.get("q")}#${searchParams.get("page")}`
  );
  if (!answer) return new Response("{}", { status: 500 });
  return Response.json({
    object: "list",
    total_cards: answer.cards.length,
    has_more: answer.more ?? false,
    data: answer.cards,
  });
});

const names = (cards: readonly ScryfallCard[] | null) =>
  cards?.map((card) => card.printed_name ?? card.name);

describe("loadServedGameChangers", () => {
  beforeEach(() => {
    scryfallCacheDb.reset();
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GITHUB_ACTIONS", undefined);
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    answers = new Map([["is:gamechanger#1", { cards: [RIFT, RHYSTIC] }]]);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("reads the English list with one search", async () => {
    expect(names(await loadServedGameChangers("en"))).toEqual([
      "Cyclonic Rift",
      "Rhystic Study",
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows a card's printing in the reader's language, and keeps the others in English", async () => {
    answers.set("is:gamechanger lang:fr#1", { cards: [FAILLE] });

    expect(names(await loadServedGameChangers("fr"))).toEqual([
      "Faille cyclonique",
      "Rhystic Study",
    ]);
  });

  it("asks Scryfall nothing while the shared cache holds the list", async () => {
    await loadServedGameChangers("en");
    fetchMock.mockClear();

    expect(names(await loadServedGameChangers("en"))).toHaveLength(2);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps only what a tile and its zoom draw", async () => {
    const [rift] = (await loadServedGameChangers("en")) ?? [];

    expect(rift).toMatchObject({
      id: RIFT.id,
      name: "Cyclonic Rift",
      type_line: "Instant",
      image_uris: IMAGES,
    });
    const sent = JSON.stringify(rift);
    expect(sent).not.toContain("png");
    expect(sent).not.toContain("legalities");
    expect(sent).not.toContain("oracle_text");
  });

  it("keeps the front face's image of a double-faced card, and leaves its back out", async () => {
    const back = { name: "Back", image_uris: { grid: "https://back.webp" } };
    answers.set("is:gamechanger#1", {
      cards: [
        aScryfallCard({
          id: RIFT.id,
          name: "Front // Back",
          image_uris: undefined,
          card_faces: [{ name: "Front", image_uris: IMAGES }, back],
        }),
      ],
    });

    const [card] = (await loadServedGameChangers("en")) ?? [];

    expect(card?.card_faces).toHaveLength(1);
    expect(card?.card_faces?.[0]).toMatchObject({
      name: "Front",
      image_uris: IMAGES,
    });
  });

  it("follows the list onto its next page", async () => {
    answers.set("is:gamechanger#1", { cards: [RIFT], more: true });
    answers.set("is:gamechanger#2", { cards: [RHYSTIC] });

    expect(names(await loadServedGameChangers("en"))).toEqual([
      "Cyclonic Rift",
      "Rhystic Study",
    ]);
  });

  it.each([
    ["the English list", "fr", "is:gamechanger lang:fr#1"],
    ["the translated list", "fr", "is:gamechanger#1"],
  ])("serves no list when %s cannot be read", async (_name, locale, only) => {
    answers = new Map([[only, { cards: [RIFT] }]]);

    expect(await loadServedGameChangers(locale)).toBeNull();
  });

  it("serves no list when a later page cannot be read, rather than a cut one", async () => {
    answers.set("is:gamechanger#1", { cards: [RIFT], more: true });

    expect(await loadServedGameChangers("en")).toBeNull();
  });

  it("serves no list when Scryfall finds no Game Changer, so the browser asks again", async () => {
    answers.set("is:gamechanger#1", { cards: [] });

    expect(await loadServedGameChangers("en")).toBeNull();
  });

  it("asks nobody anything in a build on GitHub Actions", async () => {
    vi.stubEnv("GITHUB_ACTIONS", "true");

    expect(await loadServedGameChangers("en")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
