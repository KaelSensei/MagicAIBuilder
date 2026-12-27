/**
 * A decklist pasted with the names printed on French cards (I-11): the preview says which card
 * each one became, and the deck holds the card its English name finds.
 *
 * Scryfall and the deck API are replaced at the HTTP boundary by MSW (ADR 0005). The stand-in
 * answers as the live endpoints did on 2026-12-26: the collection knows English names only, and an
 * exact term of a French search ignores accents, capitals and the kind of apostrophe.
 */
import { fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { useDeckStore } from "@/lib/deck/store";
import { logger } from "@/lib/logger";
import { __resetRateLimiter } from "@/lib/scryfall/client";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi } from "@/test/in-memory-deck-api";
import type { TestLocale } from "@/test/intl-catalogs";
import { setupMsw } from "@/test/msw";
import { noSavedPrintingRule } from "@/test/no-printing-rule";
import { renderWithProviders } from "@/test/render";
import { ImportDialog } from "./ImportDialog";

/** Each card's French name; `Ombre` and `Mirage` stand for names two cards share. */
const FRENCH_NAMES: readonly (readonly [english: string, french: string])[] = [
  ["Counterspell", "Contresort"],
  ["Llanowar Elves", "Elfes de Llanowar"],
  ["Path to Exile", "Chemin vers l'exil"],
  ["Eye of Ugin", "Œil d'Ugin"],
  ["Fire // Ice", "Feu // Glace"],
  ["Sol Ring", "Anneau solaire"],
  ["Shade", "Ombre"],
  ["Shadow", "Ombre"],
  ["Mirage", "Illusion"],
  ["Phantasm", "Mirage"],
  ["Talrand, Sky Summoner", "Talrand, invocateur du ciel"],
];

function idOf(name: string): string {
  return `en-${name}`;
}

/** The printing an English name finds, in set `dsc` at its rank in the list. */
const ENGLISH: readonly ScryfallCard[] = FRENCH_NAMES.map(([name], rank) =>
  aScryfallCard({
    id: idOf(name),
    name,
    set: "dsc",
    collector_number: String(rank + 1),
    ...(name.startsWith("Talrand") && {
      type_line: "Legendary Creature — Merfolk Wizard",
    }),
  })
);

const FRENCH: readonly ScryfallCard[] = FRENCH_NAMES.map(([name, french]) => {
  const [front, back] = french.split(" // ");
  return aScryfallCard({
    id: `fr-${name}`,
    name,
    lang: "fr",
    ...(back
      ? {
          card_faces: name.split(" // ").map((face, side) => ({
            name: face,
            printed_name: side === 0 ? front : back,
            type_line: "Instant",
          })),
        }
      : { printed_name: french }),
  });
});

/** A name as Scryfall's exact terms compare it. */
function folded(name: string): string {
  return name
    .replaceAll(/œ/gi, "oe")
    .replaceAll("’", "'")
    .normalize("NFD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase();
}

const COLLECTION_REQUEST = z.object({
  identifiers: z.array(
    z.object({
      name: z.string().optional(),
      set: z.string().optional(),
      collector_number: z.string().optional(),
    })
  ),
});

/** The queries searched, and the number of collection requests. */
let searches: string[] = [];
let collections = 0;

function searchAnswer(url: string): Response {
  const query = new URL(url).searchParams.get("q") ?? "";
  searches.push(query);
  const terms = new Set(
    [...query.matchAll(/!"([^"]+)"/g)].map(([, name]) => folded(name))
  );
  const data = FRENCH.filter((card) =>
    [
      card.printed_name,
      ...(card.card_faces ?? []).map((face) => face.printed_name),
    ].some((name) => name && terms.has(folded(name)))
  );
  return data.length > 0
    ? HttpResponse.json({
        object: "list",
        total_cards: data.length,
        has_more: false,
        data,
      })
    : HttpResponse.json({ object: "error", status: 404 }, { status: 404 });
}

const api = createInMemoryDeckApi();
const server = setupMsw(
  noSavedPrintingRule,
  ...deckApiHandlers(api),
  http.get("*/api/cache/search", () => HttpResponse.json({ hit: false })),
  http.get("https://api.scryfall.com/cards/search", ({ request }) =>
    searchAnswer(request.url)
  ),
  http.get("*/cards/named", () => HttpResponse.json({}, { status: 404 })),
  http.get("*/cards/autocomplete", () =>
    HttpResponse.json({ object: "catalog", data: [] })
  ),
  http.post("*/cards/collection", async ({ request }) => {
    collections += 1;
    const { identifiers } = COLLECTION_REQUEST.parse(await request.json());
    const data = identifiers.flatMap(
      ({ name, set, collector_number }) =>
        ENGLISH.find((card) =>
          name === undefined
            ? card.set === set && card.collector_number === collector_number
            : card.name.split(" // ")[0].toLowerCase() === name.toLowerCase()
        ) ?? []
    );
    return HttpResponse.json({ object: "list", not_found: [], data });
  })
);

async function preview(
  decklist: string,
  locale: TestLocale = "fr"
): Promise<HTMLElement> {
  renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />, { locale });
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: decklist },
  });
  const labels =
    locale === "fr"
      ? { preview: "Prévisualiser la liste", confirm: "Importer cet aperçu" }
      : { preview: "Preview decklist", confirm: "Import this preview" };
  fireEvent.click(screen.getByRole("button", { name: labels.preview }));
  return screen.findByRole(
    "button",
    { name: labels.confirm },
    { timeout: 8000 }
  );
}

async function confirmImport(): Promise<void> {
  fireEvent.click(screen.getByRole("button", { name: "Importer cet aperçu" }));
  await screen.findByText(/avec succès/);
}

function rowsHeld(): string[] {
  return (useDeckStore.getState().getActiveDeck()?.cards ?? []).map(
    (card) => `${card.quantity} ${card.scryfallId} [${card.zone}]`
  );
}

/** The lines of the note that says which card each French name became. */
function namesRead(): (string | null)[] {
  const note = screen.getByText(/français reconnu/).parentElement;
  if (!note) throw new Error("the note has no box");
  return within(note)
    .getAllByRole("listitem")
    .map((line) => line.textContent);
}

beforeEach(() => {
  __resetRateLimiter();
  searches = [];
  collections = 0;
  api.reset();
  useDeckStore.setState({
    decks: { "deck-1": aDeck({ id: "deck-1", cards: [], format: "modern" }) },
    activeDeckId: "deck-1",
    undoStack: [],
  });
});

describe("ImportDialog: names printed on French cards", () => {
  it("imports the card its English name finds, and says which one it is", async () => {
    await preview("2 Contresort\n\nSideboard\n1 Elfes de Llanowar");

    expect(namesRead()).toEqual([
      "Contresort : Counterspell",
      "Elfes de Llanowar : Llanowar Elves",
    ]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await confirmImport();
    expect(rowsHeld()).toEqual([
      "2 en-Counterspell [main]",
      "1 en-Llanowar Elves [sideboard]",
    ]);
  });

  it.each([
    ["without its accents and ligature", "oeil d'ugin", "Eye of Ugin"],
    ["with a typographic apostrophe", "Chemin vers l’exil", "Path to Exile"],
    ["in capitals", "ANNEAU SOLAIRE", "Sol Ring"],
    ["by the front of a split card", "Feu", "Fire // Ice"],
    ["by both halves of a split card", "Feu // Glace", "Fire // Ice"],
    ["by both halves around a bare slash", "Feu/Glace", "Fire // Ice"],
  ])("reads a name written %s", async (_way, typed, card) => {
    await preview(`1 ${typed}`);

    expect(namesRead()).toEqual([`${typed} : ${card}`]);
  });

  it("does not take a card by the name of its second half alone", async () => {
    await preview("1 Glace");

    expect(screen.queryByText(/français reconnu/)).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Glace");
  });

  it("keeps the printing the line names", async () => {
    await preview("1 Contresort (DSC) 1");
    await confirmImport();

    expect(rowsHeld()).toEqual(["1 en-Counterspell [main]"]);
    expect(screen.queryByText(/Édition introuvable/)).not.toBeInTheDocument();
  });

  it("seats a commander named in French", async () => {
    useDeckStore.setState({
      decks: { "deck-1": aDeck({ id: "deck-1", cards: [] }) },
    });
    await preview(
      "Commander\n1 Talrand, invocateur du ciel\n\nDeck\n1 Contresort"
    );
    await confirmImport();

    expect(useDeckStore.getState().getActiveDeck()?.commander).toMatchObject({
      name: "Talrand, Sky Summoner",
    });
  });
});

describe("ImportDialog: a French name several cards share", () => {
  it("chooses none, and imports the one the player presses", async () => {
    const confirm = await preview("1 Ombre");

    expect(confirm).toBeDisabled();
    expect(
      screen.getByText(/^Ce nom désigne plusieurs cartes/)
    ).toBeInTheDocument();
    expect(screen.queryByText(/introuvable/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Shade, / }));
    fireEvent.click(screen.getByRole("button", { name: /^Shadow, / }));

    expect(screen.getByRole("button", { name: /^Shade, / })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
    expect(screen.queryByText(/plusieurs cartes/)).not.toBeInTheDocument();
    await confirmImport();
    expect(rowsHeld()).toEqual(["1 en-Shadow [main]"]);
  });

  it("asks which card is meant when a French list holds a name that is English too", async () => {
    await preview("1 Contresort\n1 Mirage");
    expect(
      screen.getByRole("button", { name: /^Mirage, / })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Phantasm, / }));
    await confirmImport();

    expect(rowsHeld()).toEqual([
      "1 en-Counterspell [main]",
      "1 en-Phantasm [main]",
    ]);
  });
});

describe("ImportDialog: what French names cost", () => {
  it("sends nothing more for a list in English", async () => {
    await preview("1 Counterspell\n1 Mirage");

    expect(searches).toEqual([]);
    expect(collections).toBe(1);
  });

  it("sends nothing more on the English site", async () => {
    await preview("1 Counterspell\n1 Contresort", "en");

    expect(searches).toEqual([]);
    expect(collections).toBe(1);
  });

  it("searches twenty names at a time", async () => {
    const unknown = Array.from(
      { length: 24 },
      (_, line) => `1 Inconnue ${line}`
    );
    await preview(["1 Contresort", ...unknown].join("\n"));

    expect(searches).toHaveLength(2);
    expect(searches[0]).toMatch(/^lang:fr unique:cards \(!"Contresort" or /);
    expect(searches[0].match(/!"/g)).toHaveLength(20);
    // The English lookup of the list, then of the one card read.
    expect(collections).toBe(2);
  });

  it("previews the list as written when the search fails", async () => {
    const logged = vi
      .spyOn(logger, "error")
      .mockImplementation(() => undefined);
    server.use(
      http.get("https://api.scryfall.com/cards/search", () =>
        HttpResponse.json({ details: "down" }, { status: 503 })
      )
    );
    const confirm = await preview("1 Counterspell\n1 Contresort");

    expect(confirm).toBeEnabled();
    expect(screen.getByRole("alert")).toHaveTextContent("Contresort");
    expect(logged).toHaveBeenCalledOnce();
    logged.mockRestore();
  });
});
