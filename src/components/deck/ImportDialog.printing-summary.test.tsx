/**
 * What an import says of the printings it added, for a player who saved a printing rule (I-57
 * requirement 3.5): how many cards each reason chose, and the names of those the rule could not
 * serve. The same player may also ask that their rule replace the printings a list names (3.2). A
 * player without a rule reads nothing more than before (D-46).
 *
 * The dialog, the deck store and the rule client are the real ones; Scryfall, the app's URL import
 * route, the rule route and the deck API are replaced at the HTTP boundary by MSW (ADR 0005).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { useCollectionStore } from "@/lib/collection/store";
import type { UrlImportCard, UrlImportResult } from "@/lib/import/url-import";
import { useDeckStore } from "@/lib/deck/store";
import type { PrintingSource } from "@/lib/printing/printing-source";
import { preferenceOf } from "@/lib/printing/printing-preference";
import { DEFAULT_PRINTING_RULE } from "@/lib/printing/printing-rule";
import type {
  RuledPrinting,
  RuledPrintingsAnswer,
} from "@/lib/printing/ruled-printing";
import { __resetRateLimiter } from "@/lib/scryfall/client";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi } from "@/test/in-memory-deck-api";
import type { TestLocale } from "@/test/intl-catalogs";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { ImportDialog } from "./ImportDialog";

const DECK_ID = "deck-1";
const LIST = [
  "1 Sol Ring (C21) 263",
  "1 Arcane Signet",
  "4 Island",
  "1 The One Ring",
  "1 Lost Card",
].join("\n");

const Lookup = z.object({
  identifiers: z.array(
    z.object({ name: z.string().optional(), set: z.string().optional() })
  ),
});

const ruled = (
  name: string,
  printingSource: PrintingSource
): RuledPrinting => ({
  name,
  columns: {
    scryfallId: `${name} by rule`,
    imageUri: "",
    artCropUri: "",
    price: 1,
    priceEur: 0.8,
    printingSource,
  },
});
/** The rule decides every card nobody named a printing for, but "Lost Card". */
const RULED: RuledPrintingsAnswer = {
  hasRule: true,
  printings: [
    ruled("Arcane Signet", "owned"),
    ruled("Island", "rule"),
    ruled("The One Ring", "fallback"),
  ],
};
const NO_RULE: RuledPrintingsAnswer = { hasRule: false, printings: [] };

const api = createInMemoryDeckApi();
let answer: RuledPrintingsAnswer | null;
let isRuleSaved: boolean;
let asked: readonly string[][];
const Names = z.object({ names: z.array(z.string()) });
const server = setupMsw(
  http.get("/api/decks/:id/printing-rule", ({ params }) =>
    HttpResponse.json({
      deck:
        params.id === DECK_ID && isRuleSaved
          ? preferenceOf(DEFAULT_PRINTING_RULE)
          : null,
      account: null,
    })
  ),
  http.post("/api/printings/resolve", async ({ request }) => {
    asked = [...asked, Names.parse(await request.json()).names];
    return answer
      ? HttpResponse.json(answer)
      : new HttpResponse(null, { status: 502 });
  }),
  http.post("*/cards/collection", async ({ request }) => {
    const { identifiers } = Lookup.parse(await request.json());
    return HttpResponse.json({
      object: "list",
      not_found: [],
      data: identifiers.map(({ name, set }) =>
        set
          ? aScryfallCard({
              id: "c21-263",
              name: "Sol Ring",
              set: "c21",
              collector_number: "263",
            })
          : aScryfallCard({
              id: `${name} by name`,
              name,
              type_line: name === "Island" ? "Basic Land — Island" : "Artifact",
            })
      ),
    });
  }),
  ...deckApiHandlers(api)
);

beforeEach(() => {
  vi.resetModules();
  api.reset();
  answer = RULED;
  isRuleSaved = true;
  asked = [];
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
  useDeckStore.setState({
    decks: { [DECK_ID]: aDeck({ id: DECK_ID, cards: [], cardRowCount: 0 }) },
    activeDeckId: DECK_ID,
    undoStack: [],
  });
});

afterEach(() => {
  __resetRateLimiter();
});

/** The lines of the summary, once the import says it is done. */
async function summaryOf(
  list: string,
  locale: TestLocale = "en"
): Promise<readonly (string | null)[]> {
  const words = {
    en: [
      "Preview decklist",
      "Import this preview",
      "How the printings were chosen",
    ],
    fr: [
      "Prévisualiser la liste",
      "Importer cet aperçu",
      "Comment les éditions ont été choisies",
    ],
  } as const;
  const [preview, confirm, title] = words[locale];
  renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />, { locale });
  fireEvent.change(screen.getByRole("textbox"), { target: { value: list } });
  fireEvent.click(screen.getByRole("button", { name: preview }));
  fireEvent.click(await screen.findByRole("button", { name: confirm }));
  await screen.findByText(/Successfully imported|importées? avec succès/);
  const region = screen
    .queryByText(title)
    ?.closest<HTMLElement>("[aria-live=polite]");
  return region
    ? within(region)
        .getAllByRole("listitem")
        .map(({ textContent }) => textContent)
    : [];
}

describe("the summary of an import under a printing rule", () => {
  it("counts the copies each reason chose, and names the cards the rule could not serve", async () => {
    expect(await summaryOf(LIST)).toEqual([
      "1 card: the printing your list names.",
      "1 card: a printing you own.",
      "4 cards: chosen by your printing rule.",
      "1 card: your rule leaves out every printing, so you get the best one left (The One Ring).",
      "1 card: your rule gave no answer, so you get the usual printing (Lost Card).",
    ]);
  });

  it("says it in French", async () => {
    expect(await summaryOf("4 Island\n1 Lost Card", "fr")).toEqual([
      "4 cartes : l’édition choisie par votre règle.",
      "1 carte : votre règle n’a pas donné de réponse, vous avez donc l’édition habituelle (Lost Card).",
    ]);
  });

  it("does not count copies added to a row the deck held, whose printing stays", async () => {
    useDeckStore.setState({
      decks: {
        [DECK_ID]: aDeck({
          id: DECK_ID,
          cards: [
            aDeckCard({
              id: "held",
              name: "Island",
              typeLine: "Basic Land — Island",
            }),
          ],
        }),
      },
    });

    expect(await summaryOf("4 Island\n1 Arcane Signet")).toEqual([
      "1 card: a printing you own.",
    ]);
  });

  it.each([
    ["the player saved no rule", () => (answer = NO_RULE), "1 Arcane Signet"],
    ["the server does not answer", () => (answer = null), "1 Arcane Signet"],
    ["the list names every printing", () => undefined, "1 Sol Ring (C21) 263"],
  ])("says nothing when %s", async (_, given, list) => {
    given();

    expect(await summaryOf(list)).toEqual([]);
  });
});

describe("the summary of an import for a player who pinned printings and saved no rule", () => {
  const pinnedOnly = (...printings: RuledPrintingsAnswer["printings"]) => {
    answer = { hasRule: false, pins: { lost: [] }, printings };
  };

  it.each<[TestLocale, string]>([
    ["en", "1 card: a printing you pinned."],
    ["fr", "1 carte : une édition que vous avez épinglée."],
  ])(
    "counts the pinned cards and says nothing of the others (%s)",
    async (locale, line) => {
      pinnedOnly(ruled("Arcane Signet", "pin"));

      expect(await summaryOf("1 Arcane Signet\n4 Island", locale)).toEqual([
        line,
      ]);
    }
  );

  it("is absent when no card of the list is pinned", async () => {
    pinnedOnly();

    expect(await summaryOf("4 Island")).toEqual([]);
  });

  // The list names it: that goes before a pin (2.1).
  it("keeps the printing the list names", async () => {
    pinnedOnly(ruled("Sol Ring", "pin"));

    expect(await summaryOf("1 Sol Ring (C21) 263")).toEqual([]);
    expect(useDeckStore.getState().decks[DECK_ID]?.cards).toMatchObject([
      { scryfallId: "c21-263", printingSource: "source" },
    ]);
  });
});

describe("the option to use the rule for every card", () => {
  const OPTION = "Use my printing rule for every card";
  const NAMED = "1 Sol Ring (C21) 263\n1 Arcane Signet";

  async function preview(list: string) {
    renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: list } });
    fireEvent.click(screen.getByRole("button", { name: "Preview decklist" }));
    return screen.findByRole("button", { name: "Import this preview" });
  }

  /** Imports the list under the option, and reads the summary and the rows of the deck. */
  async function importUnderRule(list: string) {
    const confirm = await preview(list);
    fireEvent.click(await screen.findByRole("checkbox", { name: OPTION }));
    fireEvent.click(confirm);
    const title = await screen.findByText("How the printings were chosen");
    const region = title.closest<HTMLElement>("[aria-live=polite]");
    const rows = useDeckStore.getState().decks[DECK_ID]?.cards ?? [];
    return {
      summary: region
        ? within(region)
            .getAllByRole("listitem")
            .map(({ textContent }) => textContent)
        : [],
      printings: rows.map(({ name, scryfallId, printingSource }) => [
        name,
        scryfallId,
        printingSource,
      ]),
    };
  }

  it("is off at first, so the list's printings are kept", async () => {
    fireEvent.click(await preview(NAMED));
    await screen.findByText(/Successfully imported/);

    expect(screen.getByRole("checkbox", { name: OPTION })).not.toBeChecked();
    expect(asked).toEqual([["Arcane Signet"]]);
  });

  it("gives the rule's printing to a card whose printing the list names", async () => {
    answer = {
      hasRule: true,
      printings: [ruled("Sol Ring", "rule"), ruled("Arcane Signet", "owned")],
    };

    expect(await importUnderRule(NAMED)).toEqual({
      summary: [
        "1 card: a printing you own.",
        "1 card: chosen by your printing rule.",
      ],
      printings: [
        ["Sol Ring", "Sol Ring by rule", "rule"],
        ["Arcane Signet", "Arcane Signet by rule", "owned"],
      ],
    });
    expect(asked).toEqual([["Sol Ring", "Arcane Signet"]]);
  });

  it.each([
    [
      "the rule cannot decide",
      () => (answer = { hasRule: true, printings: [] }),
    ],
    ["the server does not answer", () => (answer = null)],
  ])("keeps the list's printing, and says so, when %s", async (_, given) => {
    given();

    expect(await importUnderRule("1 Sol Ring (C21) 263")).toEqual({
      summary: ["1 card: the printing your list names."],
      printings: [["Sol Ring", "c21-263", "source"]],
    });
  });

  it("is not offered when the list names no printing: the rule already chooses", async () => {
    await preview("1 Arcane Signet");
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("is not offered to a player who saved no rule", async () => {
    isRuleSaved = false;
    await preview(NAMED);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("is asked again for another list", async () => {
    await preview(NAMED);
    fireEvent.click(await screen.findByRole("checkbox", { name: OPTION }));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "1 Sol Ring (C21) 263" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Preview decklist" }));
    expect(
      await screen.findByRole("checkbox", { name: OPTION })
    ).not.toBeChecked();
  });
});

describe("the import of a deck from its address", () => {
  const siteCard = (name: string): UrlImportCard => ({
    name,
    quantity: 1,
    isCommander: false,
    isPartner: false,
    zone: "main",
  });

  /** Imports one card from a deck site, and hears whether the dialog closes. */
  async function importFromUrl() {
    const deck: UrlImportResult = {
      name: "Site deck",
      source: "archidekt",
      cards: [siteCard("Arcane Signet")],
      ignored: [],
    };
    server.use(http.post("*/api/import/url", () => HttpResponse.json(deck)));
    const onOpenChange = vi.fn();
    renderWithProviders(<ImportDialog open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole("button", { name: "From URL" }));
    fireEvent.change(screen.getByRole("textbox", { name: /publicId/ }), {
      target: { value: "https://archidekt.com/decks/1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Import" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Import this preview" })
    );
    return onOpenChange;
  }

  it("leaves the dialog open on the summary", async () => {
    const onOpenChange = await importFromUrl();

    expect(
      await screen.findByText("1 card: a printing you own.")
    ).toBeVisible();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("offers the rule for the printings the site names", async () => {
    const deck: UrlImportResult = {
      name: "Site deck",
      source: "archidekt",
      cards: [
        {
          ...siteCard("Sol Ring"),
          printing: { setCode: "c21", collectorNumber: "263" },
        },
      ],
      ignored: [],
    };
    answer = { hasRule: true, printings: [ruled("Sol Ring", "rule")] };
    server.use(http.post("*/api/import/url", () => HttpResponse.json(deck)));
    renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "From URL" }));
    fireEvent.change(screen.getByRole("textbox", { name: /publicId/ }), {
      target: { value: "https://archidekt.com/decks/1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Import" }));
    fireEvent.click(
      await screen.findByRole("checkbox", {
        name: "Use my printing rule for every card",
      })
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Import this preview" })
    );

    expect(
      await screen.findByText("1 card: chosen by your printing rule.")
    ).toBeVisible();
  });

  it("closes the dialog as before for a player without a rule", async () => {
    answer = NO_RULE;

    const onOpenChange = await importFromUrl();

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});
