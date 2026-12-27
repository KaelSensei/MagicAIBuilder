/**
 * An import whose source names the printing of its cards (I-62 slice 1, I-57
 * requirement 3.2): a pasted line's `(SET) number`, a CSV row, a deck site's
 * answer. The deck receives that printing, and a line whose printing is not
 * found is imported by its name and listed.
 *
 * Scryfall, the app's URL import route and the deck API are replaced at the HTTP boundary by MSW (ADR 0005),
 * the deck API by the shared in-memory fake. The dialog, the deck store, the
 * collection store and the lookup are the real ones.
 */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { useCollectionStore } from "@/lib/collection/store";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import type { UrlImportCard, UrlImportResult } from "@/lib/import/url-import";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { __resetRateLimiter } from "@/lib/scryfall/client";
import { RECORDED_CATALOG_CARDS } from "@/lib/scryfall/fixtures/catalog-cards-v1";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aCollectionCard } from "@/test/builders/collection";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi } from "@/test/in-memory-deck-api";
import type { TestLocale } from "@/test/intl-catalogs";
import { aTextFile } from "@/test/builders/text-file";
import { setupMsw } from "@/test/msw";
import { noSavedPrintingRule } from "@/test/no-printing-rule";
import { renderWithProviders } from "@/test/render";
import { ImportDialog } from "./ImportDialog";

const DECK_ID = "deck-1";
const PARTNER = { oracle_text: "Partner", type_line: "Legendary Creature" };
const ISLAND = { type_line: "Basic Land — Island" };

/** A printing whose id is its set and number. */
function aPrinting(
  name: string,
  set: string,
  number: string,
  details: Partial<ScryfallCard> = {}
): ScryfallCard {
  return aScryfallCard({
    id: `${set}-${number}`,
    name,
    set,
    collector_number: number,
    ...details,
  });
}

const SOL_RING_BY_ID = "a73297d2-580c-4174-a427-265f6916d09f";
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

const SIGNET = aPrinting("Arcane Signet", "eld", "331");

/** What Scryfall knows; the first printing of a name is the one a name finds. */
const CATALOG: readonly ScryfallCard[] = [
  aPrinting("Sol Ring", "msc", "210"),
  aPrinting("Sol Ring", "c21", "263"),
  aPrinting("Sol Ring", "cmr", "472", { id: SOL_RING_BY_ID }),
  SIGNET,
  aPrinting("Fountain of Renewal", "plst", "M19-235"),
  aPrinting("Lightning Greaves", "cmm", "396"),
  aPrinting("Negate", "mom", "68"),
  aPrinting("Lightning Bolt", "m11", "149"),
  aPrinting("Lightning Bolt", "2xm", "117"),
  aPrinting("Island", "one", "270", ISLAND),
  aPrinting("Island", "neo", "293", ISLAND),
  aPrinting("Thrasios, Triton Hero", "lcc", "1", PARTNER),
  aPrinting("Thrasios, Triton Hero", "c16", "46", PARTNER),
  aPrinting("Tymna the Weaver", "c16", "48", PARTNER),
];

const COLLECTION_REQUEST = z.object({
  identifiers: z.array(
    z.object({
      id: z.string().optional(),
      name: z.string().optional(),
      set: z.string().optional(),
      collector_number: z.string().optional(),
    })
  ),
});

const api = createInMemoryDeckApi();
const server = setupMsw(
  noSavedPrintingRule,
  ...deckApiHandlers(api),
  http.post("*/cards/collection", async ({ request }) => {
    const { identifiers } = COLLECTION_REQUEST.parse(await request.json());
    const data = identifiers.flatMap(
      ({ id, name, set, collector_number }) =>
        CATALOG.find((card) => {
          if (id !== undefined) return card.id === id;
          return name === undefined
            ? card.set === set && card.collector_number === collector_number
            : card.name === name;
        }) ?? []
    );
    return HttpResponse.json({ object: "list", not_found: [], data });
  })
);

/** The dialog's two buttons on the way to an import, in each test locale. */
const BUTTONS: Readonly<
  Record<TestLocale, { preview: string; confirm: string }>
> = {
  en: { preview: "Preview decklist", confirm: "Import this preview" },
  fr: { preview: "Prévisualiser la liste", confirm: "Importer cet aperçu" },
};

/** Opens `deck` in the builder. */
function openDeck(deck: Partial<Deck> = {}): void {
  const id = deck.id ?? DECK_ID;
  useDeckStore.setState({
    decks: { [id]: aDeck({ id, cards: [], cardRowCount: 0, ...deck }) },
    activeDeckId: id,
    undoStack: [],
  });
}

/** Pastes `decklist` and waits for its preview, in `locale`. */
async function previewDecklist(
  decklist: string,
  locale: TestLocale = "en"
): Promise<HTMLElement> {
  renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />, { locale });
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: decklist },
  });
  fireEvent.click(
    screen.getByRole("button", { name: BUTTONS[locale].preview })
  );
  return screen.findByRole("button", { name: BUTTONS[locale].confirm });
}

/** Pastes `decklist`, confirms its preview and waits for the import to end. */
async function importDecklist(
  decklist: string,
  locale: TestLocale = "en"
): Promise<void> {
  fireEvent.click(await previewDecklist(decklist, locale));
  await waitFor(() =>
    expect(
      screen.getByText(/Successfully imported|importées avec succès/)
    ).toBeInTheDocument()
  );
}

/** The open deck's rows, as `"<quantity> <printing> [<zone>]"`. */
function rowsHeld(): string[] {
  const deck = useDeckStore.getState().getActiveDeck();
  return (deck?.cards ?? []).map(
    (card) => `${card.quantity} ${card.scryfallId} [${card.zone}]`
  );
}

beforeEach(() => {
  api.reset();
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
  openDeck();
});

afterEach(() => {
  __resetRateLimiter();
});

describe("ImportDialog: a line that names its printing", () => {
  it("imports that printing into an account's deck, each line in its zone", async () => {
    await importDecklist(
      "1 Sol Ring (C21) 263\nSideboard\n1 Negate (MOM) 68\nConsidering\n1 Fountain of Renewal (PLST) M19-235"
    );

    expect(rowsHeld()).toEqual([
      "1 c21-263 [main]",
      "1 mom-68 [sideboard]",
      "1 plst-M19-235 [maybeboard]",
    ]);
    expect(api.addCard).toHaveBeenCalledWith(
      expect.objectContaining({ deckId: DECK_ID }),
      expect.objectContaining({ scryfallId: "c21-263" })
    );
  });

  it("imports that printing into the guest deck", async () => {
    openDeck({ id: GUEST_DECK_ID });

    await importDecklist("1 Sol Ring (C21) 263");

    expect(rowsHeld()).toEqual(["1 c21-263 [main]"]);
  });

  // I-62 requirement 6.3: owned-first never replaces a source printing.
  it("keeps it when the player owns another printing of the card", async () => {
    useCollectionStore.setState({
      collectionCards: {
        "msc-210": aCollectionCard({
          scryfallId: "msc-210",
          name: "Sol Ring",
          quantity: 1,
        }),
      },
    });

    await importDecklist("1 Sol Ring (C21) 263");

    expect(rowsHeld()).toEqual(["1 c21-263 [main]"]);
  });

  it("seats the commander and partner in the printings the list names", async () => {
    await importDecklist(
      "Commander\n1 Thrasios, Triton Hero (C16) 46\n1 Tymna the Weaver (C16) 48"
    );

    expect(useDeckStore.getState().getActiveDeck()).toMatchObject({
      commander: { scryfallId: "c16-46" },
      partner: { scryfallId: "c16-48" },
    });
  });

  it("keeps the commander's printing when the list also holds the card by its name alone", async () => {
    await importDecklist(
      "Commander\n1 Thrasios, Triton Hero (C16) 46\nConsidering\n1 Thrasios, Triton Hero"
    );

    expect(useDeckStore.getState().getActiveDeck()?.commander).toMatchObject({
      scryfallId: "c16-46",
    });
  });

  // CR 903.5b exempts basic lands from the singleton rule.
  it("imports a basic land in two printings as two rows, with their quantities", async () => {
    await importDecklist("5 Island (ONE) 270\n4 Island (NEO) 293");

    expect(rowsHeld()).toEqual(["5 one-270 [main]", "4 neo-293 [main]"]);
  });

  it("leaves a line without a printing to its name, beside a line of the same card that names one", async () => {
    await importDecklist("4 Island (NEO) 293\nSideboard\n3 Island");

    expect(rowsHeld()).toEqual(["4 neo-293 [main]", "3 one-270 [sideboard]"]);
  });

  it("lists nothing as fallen back when every printing is found", async () => {
    await previewDecklist("1 Sol Ring (C21) 263\n1 Arcane Signet (ELD) 331");

    expect(screen.queryByText(/Printing not found/)).not.toBeInTheDocument();
  });
});

describe("ImportDialog: a line with a finish mark", () => {
  // The deck stores no finish (I-37 slice 12): the printing is kept and nothing is said of the foil.
  it("imports the printing of a foil and of an etched line", async () => {
    await importDecklist(
      "1 Sol Ring (C21) 263 *F*\n1 Arcane Signet (ELD) 331 *E*"
    );

    expect(rowsHeld()).toEqual(["1 c21-263 [main]", "1 eld-331 [main]"]);
    expect(screen.queryByText(/foil/i)).not.toBeInTheDocument();
  });

  it("adds the foil copies of a printing to its plain ones, as one row", async () => {
    await importDecklist("4 Island (ONE) 270\n1 Island (ONE) 270 *F*");

    expect(rowsHeld()).toEqual(["5 one-270 [main]"]);
  });
});

/** Chooses a `.csv` file of `csv` and waits for its rows to reach the text box. */
async function chooseCsv(csv: string): Promise<void> {
  renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />);
  await userEvent.upload(
    screen.getByLabelText("Decklist files"),
    aTextFile("export.csv", csv)
  );
  expect(await screen.findByText(/Read export\.csv/)).toBeInTheDocument();
}

/** Previews and confirms what the text box holds. */
async function confirmText(): Promise<void> {
  fireEvent.click(screen.getByRole("button", { name: BUTTONS.en.preview }));
  fireEvent.click(
    await screen.findByRole("button", { name: BUTTONS.en.confirm })
  );
  expect(await screen.findByText(/Successfully imported/)).toBeInTheDocument();
}

describe("ImportDialog: a CSV row that names its printing", () => {
  it("imports it by its Scryfall id, or by its set and number", async () => {
    await chooseCsv(
      `Name,Set code,Collector number,Quantity,Scryfall ID\nSol Ring,C21,263,1,${SOL_RING_BY_ID}\nIsland,NEO,293,4,`
    );
    await confirmText();

    expect(rowsHeld()).toEqual([
      `1 ${SOL_RING_BY_ID} [main]`,
      "4 neo-293 [main]",
    ]);
  });

  it("lists the row by its name when no card has its Scryfall id, and imports it by name", async () => {
    await chooseCsv(`Name,Quantity,Scryfall ID\nSol Ring,1,${UNKNOWN_ID}`);
    await confirmText();

    expect(rowsHeld()).toEqual(["1 msc-210 [main]"]);
    expect(screen.getByText(/Printing not found/)).toBeInTheDocument();
    expect(
      screen.getByText("Sol Ring", { selector: "li" })
    ).toBeInTheDocument();
  });
});

/** One main-deck card of the fetched deck, unless `facts` says otherwise. */
function siteCard(
  name: string,
  facts: Partial<UrlImportCard> = {}
): UrlImportCard {
  return {
    name,
    quantity: 1,
    isCommander: false,
    isPartner: false,
    zone: "main",
    ...facts,
  };
}

/** A main-deck row of `quantity` Islands in one printing. */
function heldIsland(scryfallId: string, quantity: number): DeckCard {
  return aDeckCard({
    id: `row-${scryfallId}`,
    name: "Island",
    scryfallId,
    typeLine: "Basic Land — Island",
    quantity,
  });
}

/** Opens the URL tab on a deck site that answers `cards`, and waits for the preview. */
async function previewFromUrl(
  cards: readonly UrlImportCard[],
  onOpenChange: (open: boolean) => void = vi.fn()
): Promise<HTMLElement> {
  const deck: UrlImportResult = {
    name: "Cat",
    source: "archidekt",
    cards,
    ignored: [],
  };
  server.use(http.post("*/api/import/url", () => HttpResponse.json(deck)));
  renderWithProviders(<ImportDialog open onOpenChange={onOpenChange} />);
  fireEvent.click(screen.getByRole("button", { name: "From URL" }));
  fireEvent.change(screen.getByRole("textbox", { name: /publicId/ }), {
    target: { value: "https://archidekt.com/decks/25314868" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Import" }));
  return screen.findByRole("button", { name: BUTTONS.en.confirm });
}

describe("ImportDialog: a deck site that names its cards' printings", () => {
  it("imports them, the commander's too, and closes as every card and printing was found", async () => {
    const onOpenChange = vi.fn();
    const confirm = await previewFromUrl(
      [
        siteCard("Thrasios, Triton Hero", {
          isCommander: true,
          printing: { setCode: "c16", collectorNumber: "46" },
        }),
        siteCard("Sol Ring", { printing: { scryfallId: SOL_RING_BY_ID } }),
        siteCard("Arcane Signet"),
      ],
      onOpenChange
    );
    fireEvent.click(confirm);

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(useDeckStore.getState().getActiveDeck()?.commander).toMatchObject({
      scryfallId: "c16-46",
    });
    expect(rowsHeld()).toEqual([
      `1 ${SOL_RING_BY_ID} [main]`,
      "1 eld-331 [main]",
    ]);
  });

  it("names the cards that fall back before anything is written, and stays open to list them after", async () => {
    const onOpenChange = vi.fn();
    const confirm = await previewFromUrl(
      [
        siteCard("Sol Ring", { printing: { scryfallId: UNKNOWN_ID } }),
        siteCard("Arcane Signet", {
          printing: { setCode: "eld", collectorNumber: "9999" },
        }),
      ],
      onOpenChange
    );

    expect(
      screen.getByText(
        "Printing not found for these cards, matched by name instead (2):"
      )
    ).toBeInTheDocument();
    expect(rowsHeld()).toEqual([]);

    fireEvent.click(confirm);

    expect(await screen.findByText(/2 cards added/)).toBeInTheDocument();
    expect(rowsHeld()).toEqual(["1 msc-210 [main]", "1 eld-331 [main]"]);
    expect(screen.getByText("Arcane Signet (ELD) 9999")).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  // Scryfall gives a reversible card its type line and mana value on its sides only, and names it
  // twice. The deck takes the card, once and under its own name, which the copy limit counts by
  // (CR 903.5b).
  it("imports a reversible printing under the card's own name, and goes on with the list", async () => {
    server.use(
      http.post("*/cards/collection", () =>
        HttpResponse.json({
          object: "list",
          not_found: [],
          data: [RECORDED_CATALOG_CARDS.reversible, SIGNET],
        })
      )
    );
    const onOpenChange = vi.fn();
    fireEvent.click(
      await previewFromUrl(
        [
          siteCard("Conjurer's Closet", {
            printing: { scryfallId: RECORDED_CATALOG_CARDS.reversible.id },
          }),
          siteCard("Arcane Signet", {
            printing: { setCode: "eld", collectorNumber: "331" },
          }),
        ],
        onOpenChange
      )
    );

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(useDeckStore.getState().getActiveDeck()?.cards).toMatchObject([
      {
        name: "Conjurer's Closet",
        scryfallId: RECORDED_CATALOG_CARDS.reversible.id,
        typeLine: "Artifact",
        imageUri: expect.stringContaining("/front/"),
      },
      { name: "Arcane Signet", scryfallId: "eld-331" },
    ]);
  });

  // #2234: an import adds its copies to the row held, and one undo takes them back.
  it("adds the copies to the row held in that very printing, which one undo takes back", async () => {
    openDeck({
      cards: [heldIsland("one-270", 2), heldIsland("neo-293", 5)],
      cardRowCount: 2,
    });
    const onOpenChange = vi.fn();
    fireEvent.click(
      await previewFromUrl(
        [
          siteCard("Island", {
            quantity: 4,
            printing: { setCode: "neo", collectorNumber: "293" },
          }),
        ],
        onOpenChange
      )
    );
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(rowsHeld()).toEqual(["2 one-270 [main]", "9 neo-293 [main]"]);

    await useDeckStore.getState().undo();

    expect(rowsHeld()).toEqual(["2 one-270 [main]", "5 neo-293 [main]"]);
  });
});

describe("ImportDialog: a printing that is not found", () => {
  it("names the lines that fall back in the preview, before anything is written", async () => {
    await previewDecklist(
      "1 Sol Ring (C21) 9999\n1 Lightning Greaves (PLST) M19-235\n1 Arcane Signet (ELD) 331"
    );

    expect(
      screen.getByText(
        "Printing not found for these cards, matched by name instead (2):"
      )
    ).toBeInTheDocument();
    expect(screen.getByText("Sol Ring (C21) 9999")).toBeInTheDocument();
    expect(
      screen.getByText("Lightning Greaves (PLST) M19-235")
    ).toBeInTheDocument();
    expect(rowsHeld()).toEqual([]);
  });

  it("imports those lines by name, still lists them, and ends as a warning, in French", async () => {
    await importDecklist(
      "1 Sol Ring (C21) 9999\n1 Arcane Signet (ELD) 331",
      "fr"
    );

    expect(rowsHeld()).toEqual(["1 msc-210 [main]", "1 eld-331 [main]"]);
    expect(
      screen
        .getByText("2 cartes importées avec succès.")
        .querySelector("[data-status='warn']")
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Édition introuvable pour ces cartes, reprises par leur nom (1) :"
      )
    ).toBeInTheDocument();
    expect(screen.getByText("Sol Ring (C21) 9999")).toBeInTheDocument();
  });

  it("forgets the lines that fell back when the text changes", async () => {
    await previewDecklist("1 Sol Ring (C21) 9999");

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "1 Sol Ring" },
    });

    expect(screen.queryByText("Sol Ring (C21) 9999")).not.toBeInTheDocument();
  });
});
