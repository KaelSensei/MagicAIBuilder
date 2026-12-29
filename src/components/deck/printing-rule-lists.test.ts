/**
 * A list of cards that joins a deck follows its player's saved printing rule
 * (I-57 slice 5): the decklist import, Bulk Edit and the AI wizard's build. Each
 * asks for its whole list at once (requirement 3.6), adds each card already in
 * its printing, and adds the list as before when there is no answer.
 *
 * Sociable: the real store, deck client and rule client run over MSW, with the
 * in-memory deck API behind the deck routes and the rule route answered here.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { useCollectionStore } from "@/lib/collection/store";
import type { DeckCardAddOptions } from "@/lib/deck/store";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import type { RuledPrinting } from "@/lib/printing/ruled-printing";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aCollectionCard } from "@/test/builders/collection";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { importCardsInBatches } from "./built-deck-import";
import { importIntoDeck } from "./deck-import";
import { printingsForOpenDeck } from "./printings-for-open-deck";

const DECK_ID = "deck-1";
const Names = z.object({ names: z.array(z.string()) });
const Lookup = z.object({
  identifiers: z.array(z.object({ name: z.string() })),
});

const byName = (name: string): ScryfallCard =>
  aScryfallCard({ id: `${name} by name`, name, type_line: "Artifact" });
const ruled = (name: string): RuledPrinting => ({
  name,
  columns: {
    scryfallId: `${name} by rule`,
    imageUri: `https://cards.scryfall.io/${name}`,
    artCropUri: "",
    price: 1,
    priceEur: 0.8,
    printingSource: "rule",
  },
});

const api = createInMemoryDeckApi();
let asked: string[][] = [];
/** The cards the rule decides, or why the route gives none. */
let rule:
  ((names: readonly string[]) => readonly RuledPrinting[]) | "none" | "down";
setupMsw(
  http.post("/api/printings/resolve", async ({ request }) => {
    const { names } = Names.parse(await request.json());
    asked.push(names);
    if (rule === "down") return new HttpResponse(null, { status: 502 });
    return HttpResponse.json(
      rule === "none"
        ? { hasRule: false, printings: [] }
        : { hasRule: true, printings: rule(names) }
    );
  }),
  http.post(
    "https://api.scryfall.com/cards/collection",
    async ({ request }) => {
      const { identifiers } = Lookup.parse(await request.json());
      return HttpResponse.json({
        object: "list",
        not_found: [],
        data: identifiers.map(({ name }) => byName(name)),
      });
    }
  ),
  ...deckApiHandlers(api)
);

const store = () => useDeckStore.getState();
const savedRows = () =>
  (api.savedDeck(DECK_ID)?.cards ?? []).map(
    ({ scryfallId, printingSource }) => `${scryfallId}: ${printingSource}`
  );

/** Every way a list joins a deck, given the names of its cards. */
const LISTS: readonly (readonly [
  string,
  (names: readonly string[]) => Promise<unknown>,
])[] = [
  [
    "a decklist import",
    (names) =>
      importIntoDeck(
        {
          commandZone: [],
          lines: names.map((name) => ({
            card: byName(name),
            quantity: 1,
            zone: "main",
          })),
        },
        {
          ...store(),
          openDeck: () => store().decks[DECK_ID],
          printingsByRule: printingsForOpenDeck,
        }
      ),
  ],
  [
    "Bulk Edit",
    (names) =>
      store().applyBulkEdit({
        removedCardIds: [],
        quantityChanges: [],
        printingChanges: [],
        additions: names.map((name) => ({
          card: byName(name),
          quantity: 1,
          zone: "main",
        })),
        commandZone: null,
      }),
  ],
  [
    "an AI build",
    (names) =>
      importCardsInBatches(
        names.map((name) => ({ name, category: "other", quantity: 1 })),
        {
          addDeckCard: (card: DeckCard, options: DeckCardAddOptions) =>
            store().addDeckCard(card, options),
          printingsByRule: printingsForOpenDeck,
          onProgress: () => undefined,
          mayWrite: () => true,
        }
      ),
  ],
];

beforeEach(async () => {
  // The rule client remembers that a player has no rule.
  vi.resetModules();
  api.reset();
  asked = [];
  rule = (names) => names.map(ruled);
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  api.seedDeck(emptyApiDeck(DECK_ID));
  await store().setActiveDeck(DECK_ID);
});

describe.each(LISTS)("%s", (_, join) => {
  it("is asked about in one request, and joins in the rule's printings", async () => {
    await join(["Sol Ring", "Lotus Petal"]);

    expect(savedRows()).toEqual([
      "Sol Ring by rule: rule",
      "Lotus Petal by rule: rule",
    ]);
    expect(asked).toEqual([["Sol Ring", "Lotus Petal"]]);
    expect(api.updateCardPrinting).not.toHaveBeenCalled();
  });

  it("keeps the printing it has today for a card the rule could not decide", async () => {
    rule = () => [ruled("Lotus Petal")];

    await join(["Sol Ring", "Lotus Petal"]);

    expect(savedRows()).toEqual([
      "Sol Ring by name: legacy",
      "Lotus Petal by rule: rule",
    ]);
    // Not asked again card by card.
    expect(asked).toHaveLength(1);
  });

  it.each(["none", "down"] as const)(
    "joins as before, an owned printing first, when the rule is %s",
    async (state) => {
      rule = state;
      useCollectionStore.setState({
        collectionCards: {
          owned: aCollectionCard({
            scryfallId: "Sol Ring by name",
            name: "Sol Ring",
          }),
        },
      });

      await join(["Sol Ring", "Lotus Petal"]);

      expect(savedRows()).toEqual([
        "Sol Ring by name: owned",
        "Lotus Petal by name: legacy",
      ]);
      expect(asked).toHaveLength(1);
    }
  );
});

describe("a printing the list names", () => {
  it("is kept by the import, and its line is not asked about", async () => {
    await importIntoDeck(
      {
        commandZone: [],
        lines: [
          {
            card: byName("Sol Ring"),
            printing: "source",
            quantity: 1,
            zone: "main",
          },
        ],
      },
      {
        ...store(),
        openDeck: () => store().decks[DECK_ID],
        printingsByRule: printingsForOpenDeck,
      }
    );

    expect(savedRows()).toEqual(["Sol Ring by name: source"]);
    expect(asked).toEqual([]);
  });

  it("is kept by Bulk Edit", async () => {
    await store().applyBulkEdit({
      removedCardIds: [],
      quantityChanges: [],
      printingChanges: [],
      additions: [
        {
          card: byName("Sol Ring"),
          printing: "explicit",
          quantity: 1,
          zone: "main",
        },
      ],
      commandZone: null,
    });

    expect(savedRows()).toEqual(["Sol Ring by name: explicit"]);
    expect(asked).toEqual([]);
  });
});
