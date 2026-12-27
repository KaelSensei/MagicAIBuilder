/**
 * What an import says of the printings it added, for a player who saved a printing rule (I-57
 * requirement 3.5): how many cards each reason chose, and the names of those the rule could not
 * serve. A player without a rule reads nothing more than before (D-46).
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
const server = setupMsw(
  http.post("/api/printings/resolve", () =>
    answer ? HttpResponse.json(answer) : new HttpResponse(null, { status: 502 })
  ),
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

  it("closes the dialog as before for a player without a rule", async () => {
    answer = NO_RULE;

    const onOpenChange = await importFromUrl();

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});
