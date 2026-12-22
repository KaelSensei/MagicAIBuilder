/**
 * The text import of a decklist whose lines name their printing, `(SET) number`
 * (I-62 slice 1, I-57 requirement 3.2): the deck receives that printing, and a
 * line whose printing is not found is imported by its name and listed.
 *
 * Scryfall and the deck API are replaced at the HTTP boundary by MSW (ADR 0005),
 * the deck API by the shared in-memory fake. The dialog, the deck store, the
 * collection store and the lookup are the real ones.
 */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { useCollectionStore } from "@/lib/collection/store";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { __resetRateLimiter } from "@/lib/scryfall/client";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aCollectionCard } from "@/test/builders/collection";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi } from "@/test/in-memory-deck-api";
import type { TestLocale } from "@/test/intl-catalogs";
import { setupMsw } from "@/test/msw";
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

/** What Scryfall knows; the first printing of a name is the one a name finds. */
const CATALOG: readonly ScryfallCard[] = [
  aPrinting("Sol Ring", "msc", "210"),
  aPrinting("Sol Ring", "c21", "263"),
  aPrinting("Arcane Signet", "eld", "331"),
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
      name: z.string().optional(),
      set: z.string().optional(),
      collector_number: z.string().optional(),
    })
  ),
});

const api = createInMemoryDeckApi();
setupMsw(
  ...deckApiHandlers(api),
  http.post("*/cards/collection", async ({ request }) => {
    const { identifiers } = COLLECTION_REQUEST.parse(await request.json());
    const data = identifiers.flatMap(
      ({ name, set, collector_number }) =>
        CATALOG.find((card) =>
          name === undefined
            ? card.set === set && card.collector_number === collector_number
            : card.name === name
        ) ?? []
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
    expect(screen.getByText("2 cartes importées avec succès.")).toHaveClass(
      "text-amber-400"
    );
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
