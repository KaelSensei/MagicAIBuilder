/**
 * Bulk Edit with lines that name a printing, `1 Sol Ring (C21) 263` (I-37 requirements 7.2, 7.5
 * and 7.6): the row changes in place, a printing nobody knows is refused by name, and a line that
 * names none never changes one.
 *
 * Scryfall and the deck API are replaced at the HTTP boundary by MSW (ADR 0005), the deck API by
 * the shared in-memory fake. The dialog, the deck store, the lookup and both clients are the real
 * ones.
 */
import { fireEvent, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { useCollectionStore } from "@/lib/collection/store";
import type { ApiDeck, ApiDeckCard } from "@/lib/db/deck-api";
import { useDeckStore } from "@/lib/deck/store";
import { __resetRateLimiter } from "@/lib/scryfall/client";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aCollectionCard } from "@/test/builders/collection";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { recordToasts } from "@/test/toast-recorder";
import { recordedToasts } from "@/test/toast-text";
import { BulkEditOpener } from "./testing/bulk-edit-opener";

const DECK_ID = "deck-1";

/** A printing whose id is its set and number, sold at `usd`. */
function aPrinting(
  name: string,
  set: string,
  number: string,
  usd: string,
  details: Partial<ScryfallCard> = {}
): ScryfallCard {
  return aScryfallCard({
    id: `${set}-${number}`,
    name,
    set,
    collector_number: number,
    prices: { usd, usd_foil: null, eur: null },
    image_uris: {
      small: `https://img.test/${set}-${number}/small.jpg`,
      normal: `https://img.test/${set}-${number}/normal.jpg`,
      large: `https://img.test/${set}-${number}/large.jpg`,
      png: `https://img.test/${set}-${number}/card.png`,
      art_crop: `https://img.test/${set}-${number}/art.jpg`,
      border_crop: `https://img.test/${set}-${number}/border.jpg`,
    },
    ...details,
  });
}

const ISLAND = { type_line: "Basic Land — Island" };
const PARTNER = { type_line: "Legendary Creature", oracle_text: "Partner" };
const COMPANION = { type_line: "Creature", keywords: ["Companion"] };

/** What Scryfall knows; the first printing of a name is the one a name finds. */
const CATALOG: readonly ScryfallCard[] = [
  aPrinting("Sol Ring", "msc", "210", "1.10"),
  aPrinting("Sol Ring", "c21", "263", "2.50"),
  aPrinting("Arcane Signet", "eld", "331", "0.80"),
  aPrinting("Negate", "mom", "68", "0.10"),
  aPrinting("Negate", "m20", "69", "0.20"),
  aPrinting("Island", "one", "270", "0.30", ISLAND),
  aPrinting("Island", "neo", "293", "4.00", ISLAND),
  aPrinting("Island", "unh", "137", "9.00", ISLAND),
  aPrinting("Thrasios, Triton Hero", "lcc", "1", "5.00", PARTNER),
  aPrinting("Thrasios, Triton Hero", "c16", "46", "30.00", PARTNER),
  aPrinting("Tymna the Weaver", "lcc", "2", "6.00", PARTNER),
  aPrinting("Tymna the Weaver", "c16", "48", "40.00", PARTNER),
  aPrinting("Lurrus of the Dream-Den", "iko", "226", "3.00", COMPANION),
  aPrinting("Lurrus of the Dream-Den", "piko", "226", "7.00", COMPANION),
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
/** How many times Scryfall was asked during the current test. */
let lookups = 0;
const server = setupMsw(
  ...deckApiHandlers(api),
  http.post("*/cards/collection", async ({ request }) => {
    lookups += 1;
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
const toasts = recordToasts();

/** A saved row in the printing `printing` names by its id. */
function row(
  id: string,
  name: string,
  printing: string,
  extra: Partial<ApiDeckCard> = {}
): ApiDeckCard {
  return {
    ...aDeckCard({ name }),
    id,
    deckId: DECK_ID,
    scryfallId: printing,
    imageUri: `https://img.test/${printing}/normal.jpg`,
    artCropUri: `https://img.test/${printing}/art.jpg`,
    price: 1,
    priceEur: 0.9,
    notes: null,
    isCommander: false,
    isPartner: false,
    zone: "main",
    printingSource: "owned",
    ...extra,
  };
}

/** A Sol Ring the player filed and noted, in the Commander 2023 printing. */
const SOL_RING = row("ring-row", "Sol Ring", "msc-210", {
  category: "winCondition",
  notes: "always first",
});

/** Saves this deck on the server, opens it in the builder and shows its text. */
async function openBulkEdit(
  cards: readonly ApiDeckCard[],
  {
    fields = {},
    locale = "en",
  }: { fields?: Partial<ApiDeck>; locale?: TestLocale } = {}
): Promise<HTMLTextAreaElement> {
  api.seedDeck({
    ...emptyApiDeck(DECK_ID),
    version: 1,
    ...fields,
    cards: [...cards],
  });
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  await useDeckStore.getState().setActiveDeck(DECK_ID);
  vi.clearAllMocks();
  const deck = useDeckStore.getState().decks[DECK_ID];
  if (!deck) throw new Error("the deck is open");
  renderWithProviders(<BulkEditOpener deck={deck} />, { locale });
  fireEvent.click(screen.getByRole("button", { name: "Open bulk edit" }));
  return screen.getByRole<HTMLTextAreaElement>("textbox");
}

function pressSave(): void {
  fireEvent.click(screen.getByRole("button", { name: /^(Save|Enregistrer)$/ }));
}

/** Types this text over the list and saves it. */
async function save(textarea: HTMLTextAreaElement, text: string) {
  fireEvent.change(textarea, { target: { value: text } });
  pressSave();
  expect(
    await screen.findByText(/Saved \d+ cards? successfully/)
  ).toBeInTheDocument();
}

const savedDeck = () => api.savedDeck(DECK_ID);
const savedRow = (id: string) =>
  savedDeck()?.cards.find((card) => card.id === id);
/** The copies saved in each printing of a card, in the deck's order. */
const savedCopies = (name: string) =>
  (savedDeck()?.cards ?? [])
    .filter((card) => card.name === name)
    .map((card) => [card.scryfallId, card.quantity]);

beforeEach(() => {
  api.reset();
  lookups = 0;
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
});

afterEach(() => {
  __resetRateLimiter();
});

describe("a line that names a printing", () => {
  it("changes the row to it in place: same id, note, category and zone, the printing's image and prices", async () => {
    const textarea = await openBulkEdit([SOL_RING]);

    await save(textarea, "Deck\n1 Sol Ring (C21) 263");

    expect(savedDeck()?.cards).toEqual([
      {
        ...SOL_RING,
        scryfallId: "c21-263",
        imageUri: "https://img.test/c21-263/normal.jpg",
        artCropUri: "https://img.test/c21-263/art.jpg",
        price: 2.5,
        // Scryfall sent no euros for this printing: the old ones leave with the old printing.
        priceEur: null,
        printingSource: "explicit",
      },
    ]);
    expect(useDeckStore.getState().decks[DECK_ID]?.cards).toEqual([
      expect.objectContaining({
        id: "ring-row",
        scryfallId: "c21-263",
        price: 2.5,
        notes: "always first",
      }),
    ]);
  });

  it("changes nothing when the row is in that printing already", async () => {
    const textarea = await openBulkEdit([SOL_RING]);

    await save(textarea, "Deck\n1 Sol Ring (MSC) 210");

    expect(api.applyCardChanges).not.toHaveBeenCalled();
    expect(savedDeck()?.cards).toEqual([SOL_RING]);
  });

  it("changes a sideboard row where it is", async () => {
    const textarea = await openBulkEdit([
      SOL_RING,
      row("side-row", "Negate", "mom-68", { zone: "sideboard", quantity: 2 }),
    ]);

    await save(
      textarea,
      textarea.value.replace("2 Negate", "3 Negate (M20) 69")
    );

    expect(savedRow("side-row")).toMatchObject({
      zone: "sideboard",
      scryfallId: "m20-69",
      quantity: 3,
      price: 0.2,
    });
    expect(savedRow("ring-row")).toEqual(SOL_RING);
  });

  it("adds a new card in it, not in the printing the player owns", async () => {
    useCollectionStore.setState({
      collectionCards: {
        "msc-210": aCollectionCard({ scryfallId: "msc-210", name: "Sol Ring" }),
      },
    });
    const textarea = await openBulkEdit([]);

    await save(textarea, "Deck\n1 Sol Ring (C21) 263");

    expect(savedCopies("Sol Ring")).toEqual([["c21-263", 1]]);
  });

  it("gives its printing to the land on its own line, and leaves the other one alone", async () => {
    const textarea = await openBulkEdit([
      row("one-row", "Island", "one-270", { quantity: 5 }),
      row("neo-row", "Island", "neo-293", { quantity: 5 }),
    ]);
    expect(textarea).toHaveValue("Deck\n5 Island\n5 Island");

    await save(textarea, "Deck\n5 Island\n5 Island (UNH) 137");

    expect(savedCopies("Island")).toEqual([
      ["one-270", 5],
      ["unh-137", 5],
    ]);
    expect(savedRow("neo-row")).toMatchObject({ scryfallId: "unh-137" });
  });
});

describe("a line without a printing", () => {
  it("keeps the printing its card has, whatever its new quantity", async () => {
    const textarea = await openBulkEdit([
      row("neo-row", "Island", "neo-293", { quantity: 5 }),
      SOL_RING,
    ]);

    await save(textarea, "Deck\n7 Island\n1 Sol Ring (C21) 263");

    expect(savedCopies("Island")).toEqual([["neo-293", 7]]);
  });
});

describe("the command zone", () => {
  const LEADERS = [
    row("thrasios-row", "Thrasios, Triton Hero", "lcc-1", {
      category: "commander",
      isCommander: true,
      notes: "the first one",
    }),
    row("tymna-row", "Tymna the Weaver", "lcc-2", {
      category: "commander",
      isCommander: true,
      isPartner: true,
    }),
    row("lurrus-row", "Lurrus of the Dream-Den", "iko-226", {
      category: "companion",
    }),
  ];
  const FIELDS: Partial<ApiDeck> = {
    commanderId: "lcc-1",
    commanderName: "Thrasios, Triton Hero",
    partnerId: "lcc-2",
    companionId: "iko-226",
    pairingType: "partner",
  };

  it.each([
    ["commander", "Thrasios, Triton Hero", "(C16) 46", "c16-46"],
    ["partner", "Tymna the Weaver", "(C16) 48", "c16-48"],
    ["companion", "Lurrus of the Dream-Den", "(PIKO) 226", "piko-226"],
  ] as const)(
    "changes the %s's printing in place, and the deck's record of it",
    async (slot, name, printing, id) => {
      const textarea = await openBulkEdit(LEADERS, { fields: FIELDS });

      await save(
        textarea,
        textarea.value.replace(`1 ${name}`, `1 ${name} ${printing}`)
      );

      expect(savedDeck()).toMatchObject({ ...FIELDS, [`${slot}Id`]: id });
      expect(savedDeck()?.cards).toEqual(
        LEADERS.map((leader) =>
          leader.name === name
            ? expect.objectContaining({
                id: leader.id,
                scryfallId: id,
                notes: leader.notes,
                category: leader.category,
              })
            : leader
        )
      );
    }
  );

  it("seats a new partner in the printing its line names", async () => {
    const [thrasios] = LEADERS;
    const textarea = await openBulkEdit(thrasios ? [thrasios] : [], {
      fields: { commanderId: "lcc-1", commanderName: "Thrasios, Triton Hero" },
    });

    await save(
      textarea,
      "Commander\n1 Thrasios, Triton Hero\n\nPartner\n1 Tymna the Weaver (C16) 48\n\nDeck"
    );

    expect(savedDeck()).toMatchObject({
      commanderId: "lcc-1",
      partnerId: "c16-48",
    });
    expect(savedCopies("Tymna the Weaver")).toEqual([["c16-48", 1]]);
  });

  // CR 903.3: a commander left over in a format without one is a card of the deck.
  it("changes the printing of a commander its format does not have", async () => {
    const [thrasios] = LEADERS;
    const textarea = await openBulkEdit(thrasios ? [thrasios] : [], {
      fields: { ...FIELDS, format: "modern", partnerId: null },
    });

    await save(textarea, "Deck\n1 Thrasios, Triton Hero (C16) 46");

    expect(savedDeck()?.cards).toEqual([
      expect.objectContaining({
        id: "thrasios-row",
        scryfallId: "c16-46",
        isCommander: true,
        notes: "the first one",
      }),
    ]);
  });
});

describe("a printing that cannot be used", () => {
  it.each([
    ["en", "Nothing was saved. Printing not found for: Sol Ring (C21) 999"],
    [
      "fr",
      "Rien n’a été enregistré. Édition introuvable pour : Sol Ring (C21) 999",
    ],
  ] as const)(
    "is refused by name in %s, with nothing saved and the text kept",
    async (locale, message) => {
      const textarea = await openBulkEdit(
        [SOL_RING, row("signet-row", "Arcane Signet", "eld-331")],
        { locale }
      );
      const typed = "Deck\n1 Sol Ring (C21) 999";

      fireEvent.change(textarea, { target: { value: typed } });
      pressSave();

      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(textarea).toHaveValue(typed);
      expect(api.applyCardChanges).not.toHaveBeenCalled();
    }
  );

  it("is refused when it is another card's", async () => {
    const textarea = await openBulkEdit([SOL_RING]);

    fireEvent.change(textarea, { target: { value: "1 Sol Ring (ELD) 331" } });
    pressSave();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Printing not found for: Sol Ring (ELD) 331"
    );
  });

  it("names the card instead when no card has that name", async () => {
    const textarea = await openBulkEdit([SOL_RING]);

    fireEvent.change(textarea, { target: { value: "1 Sol Rnig (C21) 263" } });
    pressSave();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nothing was saved. No card found for: Sol Rnig"
    );
  });

  it("is not called unknown when the lookup fails, and the next save works", async () => {
    server.use(
      http.post("*/cards/collection", () => HttpResponse.error(), {
        once: true,
      })
    );
    const textarea = await openBulkEdit([SOL_RING]);
    const typed = "Deck\n1 Sol Ring (C21) 263";

    fireEvent.change(textarea, { target: { value: typed } });
    pressSave();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("the card lookup did not answer");
    expect(alert).not.toHaveTextContent("Printing not found");
    expect(savedDeck()?.cards).toEqual([SOL_RING]);

    await save(textarea, typed);
    expect(savedCopies("Sol Ring")).toEqual([["c21-263", 1]]);
  });
});

describe("one undo", () => {
  it("brings back every printing the save changed, in one request", async () => {
    const cards = [
      SOL_RING,
      row("neo-row", "Island", "neo-293", { quantity: 5, price: null }),
    ];
    const textarea = await openBulkEdit(cards);
    await save(textarea, "Deck\n1 Sol Ring (C21) 263\n5 Island (UNH) 137");
    api.applyCardChanges.mockClear();

    await useDeckStore.getState().undo();

    expect(savedDeck()?.cards).toEqual(cards);
    expect(api.applyCardChanges).toHaveBeenCalledOnce();
    expect(
      useDeckStore.getState().decks[DECK_ID]?.cards.map((card) => card.price)
    ).toEqual([1, null]);
    expect(recordedToasts(toasts)).toEqual([["info", "↩ Undo applied"]]);
  });
});

describe("a save with no edit", () => {
  it("changes nothing, and asks nobody anything", async () => {
    // CR 903.3: Modern has no commander, so Thrasios is one left over from another format.
    const cards = [
      row("thrasios-row", "Thrasios, Triton Hero", "c16-46", {
        category: "commander",
        isCommander: true,
        notes: "from the Commander days",
      }),
      row("lurrus-row", "Lurrus of the Dream-Den", "piko-226", {
        category: "companion",
      }),
      row("one-row", "Island", "one-270", { quantity: 60, price: 0.3 }),
      row("neo-row", "Island", "neo-293", { quantity: 60, price: 4 }),
      SOL_RING,
      row("side-row", "Negate", "m20-69", { zone: "sideboard", quantity: 2 }),
      row("maybe-row", "Negate", "mom-68", { zone: "maybeboard" }),
    ];
    await openBulkEdit(cards, {
      fields: {
        format: "modern",
        commanderId: "c16-46",
        commanderName: "Thrasios, Triton Hero",
        companionId: "piko-226",
      },
    });
    const before = savedDeck();
    const shown = useDeckStore.getState().decks[DECK_ID];

    pressSave();

    expect(
      await screen.findByText(/Saved \d+ cards successfully/)
    ).toBeInTheDocument();
    expect(savedDeck()).toEqual(before);
    expect(useDeckStore.getState().decks[DECK_ID]).toBe(shown);
    expect(api.applyCardChanges).not.toHaveBeenCalled();
    expect(lookups).toBe(0);
  });
});
