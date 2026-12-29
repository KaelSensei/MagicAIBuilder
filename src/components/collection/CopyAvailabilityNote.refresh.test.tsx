/**
 * I-16 slice 6: the free and committed counts follow the player's edits
 * without a page reload, and a failed load is not asked again for every row
 * that mounts.
 *
 * Sociable at the HTTP boundary: the real note, commitment store, deck store
 * and collection store. MSW plays the server: the commitment route answers
 * what the server holds, and each deck or collection write it serves changes
 * that (ADR 0005, rule 4). A request no handler serves fails the test.
 */
import { act, screen, waitFor } from "@testing-library/react";
import { delay, http, HttpResponse, type JsonBodyType } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { CopyAvailabilityNote } from "@/components/collection/CopyAvailabilityNote";
import { importCardsInBatches } from "@/components/deck/built-deck-import";
import {
  importIntoDeck,
  type DeckImportActions,
  type DeckImportPlan,
} from "@/components/deck/deck-import";
import type { PrintingCommitment } from "@/lib/collection/commitment-index";
import { useCopyCommitmentStore } from "@/lib/collection/copy-commitment-store";
import { useCollectionStore } from "@/lib/collection/store";
import type { CollectionCard } from "@/lib/collection/types";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { noPrintingRule } from "@/test/no-printing-rule";
import { renderWithProviders } from "@/test/render";

const COMMITMENTS_ROUTE = "/api/collection/commitments";

/**
 * Copies of Mind Stone the server holds: owned, in the open deck "deck-1",
 * and in "deck-2" (none when left out).
 */
interface Held {
  readonly owned: number;
  readonly inOpenDeck: number;
  readonly inAnotherDeck?: number;
}

/** What the server holds now. */
let held: Held = { owned: 2, inOpenDeck: 1 };
/** What the server holds once the write under test is saved. */
let heldAfterWrite: Held = held;
let commitmentReads = 0;
/** Owned printings the deck store looked up in the shared card cache. */
let ownedPrintingLookups = 0;

/** Mind Stone in the commitment index, as the route answers it for `copies`. */
function mindStoneIndex({
  owned,
  inOpenDeck,
  inAnotherDeck = 0,
}: Held): PrintingCommitment {
  const committed = inOpenDeck + inAnotherDeck;
  const decks = [
    { deckId: "deck-1", deckName: "Artifacts", quantity: inOpenDeck },
    { deckId: "deck-2", deckName: "Elves", quantity: inAnotherDeck },
  ];
  return {
    scryfallId: "mind-stone",
    owned,
    committed,
    free: owned - committed,
    decks: decks.filter((deck) => deck.quantity > 0),
  };
}

/** Saves the write under test: from now on the server holds `heldAfterWrite`. */
function saveWrite(answer: JsonBodyType) {
  held = heldAfterWrite;
  return HttpResponse.json(answer);
}

/** One promise a handler waits on, and the call that lets it go on. */
function aGate() {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open: () => open() };
}

const MIND_STONE_ROW: DeckCard = aDeckCard({
  id: "row-mind-stone",
  scryfallId: "mind-stone",
  name: "Mind Stone",
  typeLine: "Artifact",
});

/** One non-foil copy and one foil copy: two owned. */
const OWNED_ROW: CollectionCard = {
  id: "owned-1",
  scryfallId: "mind-stone",
  name: "Mind Stone",
  quantity: 1,
  foil: false,
  condition: null,
  acquiredAt: null,
  price: null,
  imageUri: "",
  createdAt: new Date("2026-11-01T00:00:00.000Z"),
};
const OWNED_FOIL_ROW: CollectionCard = {
  ...OWNED_ROW,
  id: "owned-foil",
  foil: true,
};

/** A collection row as the collection routes answer it. */
function collectionRowBody(row: CollectionCard): JsonBodyType {
  return { ...row, createdAt: row.createdAt.toISOString(), acquiredAt: null };
}

/** One deck or collection write, and the line before and after it is saved. */
interface EditCase {
  readonly edit: string;
  /** The open deck's rows before the write. */
  readonly cards: readonly DeckCard[];
  readonly before: Held;
  readonly after: Held;
  readonly write: () => Promise<unknown>;
  readonly shownBefore: string;
  readonly shownAfter: string;
}

const MIND_STONE = aScryfallCard({
  id: "mind-stone",
  name: "Mind Stone",
  type_line: "Artifact",
});

/** A decklist line of one copy of `card` in the main deck. */
function oneCopyOf(card: ScryfallCard): DeckImportPlan["lines"][number] {
  return { card, quantity: 1, zone: "main" };
}

/** Nineteen artifacts other than Mind Stone. */
const NINETEEN_ARTIFACTS: readonly ScryfallCard[] = Array.from(
  { length: 19 },
  (_, index) =>
    aScryfallCard({
      id: `artifact-${index + 1}`,
      name: `Artifact ${index + 1}`,
      type_line: "Artifact",
    })
);

/** Nineteen other artifacts, then Mind Stone: twenty lines, one copy each. */
const TWENTY_CARD_IMPORT: DeckImportPlan = {
  commandZone: [],
  lines: [...NINETEEN_ARTIFACTS, MIND_STONE].map(oneCopyOf),
};

/** The printing of each of the nineteen artifacts the player owns: same name, another Scryfall id. */
const OWNED_OTHER_PRINTINGS: readonly ScryfallCard[] = NINETEEN_ARTIFACTS.map(
  (card) =>
    aScryfallCard({
      id: `${card.id}-owned`,
      name: card.name,
      type_line: card.type_line,
    })
);

/** Mind Stone as the player owns it, and one other printing of each of the nineteen artifacts. */
function collectionOwningOtherPrintings(): Record<string, CollectionCard> {
  return Object.fromEntries([
    ["mind-stone", OWNED_ROW],
    ...OWNED_OTHER_PRINTINGS.map((printing) => [
      printing.id,
      {
        ...OWNED_ROW,
        id: `owned-${printing.id}`,
        scryfallId: printing.id,
        name: printing.name,
      },
    ]),
  ]);
}

/** How long each owned-printing lookup takes, as a request over the network does. */
const LOOKUP_LATENCY_MS = 20;

/** The shared card cache, which the deck store asks for the owned printing of each card it adds. */
const OWNED_PRINTING_LOOKUP = http.get(
  "/api/cache/cards",
  async ({ request }) => {
    ownedPrintingLookups += 1;
    const id = new URL(request.url).searchParams.get("id");
    const printing = OWNED_OTHER_PRINTINGS.find((owned) => owned.id === id);
    await delay(LOOKUP_LATENCY_MS);
    return printing
      ? HttpResponse.json({ hit: true, data: printing })
      : HttpResponse.json({ error: "not-cached" }, { status: 404 });
  }
);

/** Scryfall's answer to the wizard's lookup: every name it asked for. */
const WIZARD_LOOKUP = http.post(
  "https://api.scryfall.com/cards/collection",
  () =>
    HttpResponse.json({
      object: "list",
      not_found: [],
      data: [...NINETEEN_ARTIFACTS, MIND_STONE],
    })
);

/** The deck store's actions, as the import dialogs hand them to `importIntoDeck`. */
function deckImportActions(): DeckImportActions {
  const { addCard, setCommander, setPartner, setCompanion } =
    useDeckStore.getState();
  return {
    addCard,
    setCommander,
    setPartner,
    setCompanion,
    openDeck: () => useDeckStore.getState().decks["deck-1"],
    printingsByRule: async () => ({ hasRule: false, byName: new Map() }),
  };
}

/** Whether a card row the deck routes receive is Mind Stone. */
function isMindStoneRow(body: unknown): boolean {
  return (
    typeof body === "object" &&
    body !== null &&
    "scryfallId" in body &&
    body.scryfallId === "mind-stone"
  );
}

/** Opens "deck-1" holding `cards`. Modern allows four copies of a card (CR 100.2a). */
function openDeck(cards: readonly DeckCard[]): void {
  useDeckStore.setState({
    decks: {
      "deck-1": aDeck({
        id: "deck-1",
        name: "Artifacts",
        format: "modern",
        cards: [...cards],
      }),
    },
    activeDeckId: "deck-1",
    isSyncing: false,
    undoStack: [],
  });
}

/** A deck write the player can undo: removing Mind Stone from the open deck. */
const REMOVING_FROM_OPEN_DECK: EditCase = {
  edit: "removing the card from the open deck",
  cards: [MIND_STONE_ROW],
  before: { owned: 2, inOpenDeck: 1 },
  after: { owned: 2, inOpenDeck: 0 },
  write: () => useDeckStore.getState().removeCard("row-mind-stone"),
  shownBefore: "1 of 2 free, 0 in other decks",
  shownAfter: "2 of 2 free, 0 in other decks",
};

/** A deck write the player can undo: adding Mind Stone to the open deck. */
const ADDING_TO_OPEN_DECK: EditCase = {
  edit: "adding the card to the open deck",
  cards: [],
  before: { owned: 2, inOpenDeck: 0 },
  after: { owned: 2, inOpenDeck: 1 },
  write: () => useDeckStore.getState().addCard(MIND_STONE),
  shownBefore: "2 of 2 free, 0 in other decks",
  shownAfter: "1 of 2 free, 0 in other decks",
};

describe("CopyAvailabilityNote after an edit", () => {
  const server = setupMsw(
    noPrintingRule,
    http.get(COMMITMENTS_ROUTE, () => {
      commitmentReads += 1;
      return HttpResponse.json({ printings: [mindStoneIndex(held)] });
    }),
    http.post("/api/decks/:deckId/cards", () =>
      saveWrite({ id: "row-mind-stone-saved" })
    ),
    http.patch("/api/decks/:deckId/cards/:cardId", () => saveWrite({})),
    http.delete("/api/decks/:deckId/cards/:cardId", () => saveWrite({})),
    http.delete("/api/decks/:deckId", () => saveWrite({})),
    http.post("/api/collection", () =>
      saveWrite(collectionRowBody({ ...OWNED_ROW, id: "owned-2" }))
    ),
    http.patch("/api/collection/:id", () =>
      saveWrite({ merged: false, card: collectionRowBody(OWNED_ROW) })
    ),
    http.delete("/api/collection/:id", () => saveWrite({}))
  );

  beforeEach(() => {
    held = { owned: 2, inOpenDeck: 1 };
    heldAfterWrite = held;
    commitmentReads = 0;
    ownedPrintingLookups = 0;
    useCopyCommitmentStore.setState(
      useCopyCommitmentStore.getInitialState(),
      true
    );
    openDeck([MIND_STONE_ROW]);
    useCollectionStore.setState({
      collectionCards: { "mind-stone": OWNED_ROW },
      collectionCardsFoil: { "mind-stone": OWNED_FOIL_ROW },
      isSyncing: false,
    });
  });

  it.each<EditCase>([
    REMOVING_FROM_OPEN_DECK,
    {
      edit: "raising its quantity in the open deck",
      cards: [MIND_STONE_ROW],
      before: { owned: 2, inOpenDeck: 1 },
      after: { owned: 2, inOpenDeck: 2 },
      write: () =>
        useDeckStore.getState().updateCardQuantity("row-mind-stone", 1),
      shownBefore: "1 of 2 free, 0 in other decks",
      shownAfter: "0 of 2 free, 0 in other decks",
    },
    ADDING_TO_OPEN_DECK,
    {
      edit: "deleting the open deck",
      cards: [MIND_STONE_ROW],
      before: { owned: 2, inOpenDeck: 1 },
      after: { owned: 2, inOpenDeck: 0 },
      write: () => useDeckStore.getState().deleteDeck("deck-1"),
      shownBefore: "1 of 2 free, 0 in other decks",
      shownAfter: "2 of 2 free, 0 in other decks",
    },
    {
      edit: "adding a copy to the collection",
      cards: [MIND_STONE_ROW],
      before: { owned: 2, inOpenDeck: 1 },
      after: { owned: 3, inOpenDeck: 1 },
      write: () =>
        useCollectionStore
          .getState()
          .addToCollection({ scryfallId: "mind-stone", name: "Mind Stone" }),
      shownBefore: "1 of 2 free, 0 in other decks",
      shownAfter: "2 of 3 free, 0 in other decks",
    },
    {
      edit: "changing an owned quantity",
      cards: [MIND_STONE_ROW],
      before: { owned: 2, inOpenDeck: 1 },
      after: { owned: 4, inOpenDeck: 1 },
      write: () => useCollectionStore.getState().updateQuantity("owned-1", 3),
      shownBefore: "1 of 2 free, 0 in other decks",
      shownAfter: "3 of 4 free, 0 in other decks",
    },
    {
      edit: "removing a row from the collection",
      cards: [MIND_STONE_ROW],
      before: { owned: 2, inOpenDeck: 1 },
      after: { owned: 1, inOpenDeck: 1 },
      write: () =>
        useCollectionStore.getState().removeFromCollection("owned-foil"),
      shownBefore: "1 of 2 free, 0 in other decks",
      shownAfter: "0 of 1 free, 0 in other decks",
    },
    {
      edit: "moving an owned copy to another printing",
      cards: [MIND_STONE_ROW],
      before: { owned: 2, inOpenDeck: 1 },
      after: { owned: 1, inOpenDeck: 1 },
      write: () =>
        useCollectionStore.getState().swapPrinting("owned-foil", {
          scryfallId: "mind-stone-c21",
          name: "Mind Stone",
          imageUri: "",
          price: null,
        }),
      shownBefore: "1 of 2 free, 0 in other decks",
      shownAfter: "0 of 1 free, 0 in other decks",
    },
  ])(
    "follows $edit without a page reload",
    async ({ cards, before, after, write, shownBefore, shownAfter }) => {
      openDeck(cards);
      held = before;
      heldAfterWrite = after;
      renderWithProviders(<CopyAvailabilityNote scryfallId="mind-stone" />);
      expect(await screen.findByText(shownBefore)).toBeInTheDocument();

      await act(write);

      expect(await screen.findByText(shownAfter)).toBeInTheDocument();
    }
  );

  it.each<EditCase>([ADDING_TO_OPEN_DECK, REMOVING_FROM_OPEN_DECK])(
    "follows the undo of $edit without a page reload",
    async ({ cards, before, after, write, shownBefore, shownAfter }) => {
      openDeck(cards);
      held = before;
      heldAfterWrite = after;
      renderWithProviders(<CopyAvailabilityNote scryfallId="mind-stone" />);
      expect(await screen.findByText(shownBefore)).toBeInTheDocument();
      await act(write);
      expect(await screen.findByText(shownAfter)).toBeInTheDocument();
      heldAfterWrite = before;

      await act(() => useDeckStore.getState().undo());

      expect(await screen.findByText(shownBefore)).toBeInTheDocument();
    }
  );

  it("reads the index again once the last of two overlapping collection writes is saved", async () => {
    const removal = aGate();
    server.use(
      http.delete("/api/collection/:id", async () => {
        await removal.opened;
        held = { ...held, owned: held.owned - 1 };
        return HttpResponse.json({});
      }),
      http.patch("/api/collection/:id", () => {
        held = { ...held, owned: held.owned + 2 };
        return HttpResponse.json({
          merged: false,
          card: collectionRowBody(OWNED_ROW),
        });
      })
    );
    renderWithProviders(<CopyAvailabilityNote scryfallId="mind-stone" />);
    expect(
      await screen.findByText("1 of 2 free, 0 in other decks")
    ).toBeInTheDocument();

    const removing = useCollectionStore
      .getState()
      .removeFromCollection("owned-foil");
    await act(() => useCollectionStore.getState().updateQuantity("owned-1", 3));
    removal.open();
    await act(() => removing);

    expect(
      await screen.findByText("2 of 3 free, 0 in other decks")
    ).toBeInTheDocument();
  });

  it("reads the index again once a deck deletion that overlapped an edit of the open deck is saved", async () => {
    held = { owned: 2, inOpenDeck: 1, inAnotherDeck: 1 };
    const deletion = aGate();
    server.use(
      http.delete("/api/decks/deck-2", async () => {
        await deletion.opened;
        held = { ...held, inAnotherDeck: 0 };
        return HttpResponse.json({});
      }),
      http.delete("/api/decks/deck-1/cards/:cardId", () => {
        held = { ...held, inOpenDeck: 0 };
        return HttpResponse.json({});
      })
    );
    renderWithProviders(<CopyAvailabilityNote scryfallId="mind-stone" />);
    expect(
      await screen.findByText("0 of 2 free, 1 in another deck")
    ).toBeInTheDocument();

    const deleting = useDeckStore.getState().deleteDeck("deck-2");
    await act(() => useDeckStore.getState().removeCard("row-mind-stone"));
    await waitFor(() =>
      expect(useCopyCommitmentStore.getState().status).toBe("ready")
    );
    deletion.open();
    await act(() => deleting);

    expect(
      await screen.findByText("2 of 2 free, 0 in other decks")
    ).toBeInTheDocument();
  });

  describe("how often it reads the index", () => {
    /**
     * Saves every card row an import sends; Mind Stone's commits one copy.
     *
     * @returns the rows saved so far
     */
    function saveImportedRows(): () => number {
      let savedRows = 0;
      server.use(
        http.post("/api/decks/:deckId/cards", async ({ request }) => {
          savedRows += 1;
          if (isMindStoneRow(await request.json())) {
            held = { ...held, inOpenDeck: 1 };
          }
          return HttpResponse.json({ id: `row-saved-${savedRows}` });
        })
      );
      return () => savedRows;
    }

    it("reads it once for one edit, and shows the new count", async () => {
      heldAfterWrite = { owned: 2, inOpenDeck: 0 };
      renderWithProviders(<CopyAvailabilityNote scryfallId="mind-stone" />);
      expect(
        await screen.findByText("1 of 2 free, 0 in other decks")
      ).toBeInTheDocument();
      const readsBefore = commitmentReads;

      await act(() => useDeckStore.getState().removeCard("row-mind-stone"));

      expect(
        await screen.findByText("2 of 2 free, 0 in other decks")
      ).toBeInTheDocument();
      expect(commitmentReads - readsBefore).toBe(1);
    });

    it("reads it at most twice for a 20-card import, and shows the count once the last card is saved", async () => {
      openDeck([]);
      held = { owned: 2, inOpenDeck: 0 };
      const savedRows = saveImportedRows();
      renderWithProviders(<CopyAvailabilityNote scryfallId="mind-stone" />);
      expect(
        await screen.findByText("2 of 2 free, 0 in other decks")
      ).toBeInTheDocument();
      const readsBefore = commitmentReads;

      await act(() => importIntoDeck(TWENTY_CARD_IMPORT, deckImportActions()));

      expect(savedRows()).toBe(20);
      expect(
        await screen.findByText("1 of 2 free, 0 in other decks")
      ).toBeInTheDocument();
      expect(commitmentReads - readsBefore).toBeLessThanOrEqual(2);
    });

    describe("when the player owns another printing of each imported card", () => {
      let savedRows: () => number = () => 0;

      beforeEach(async () => {
        openDeck([]);
        held = { owned: 2, inOpenDeck: 0 };
        useCollectionStore.setState({
          collectionCards: collectionOwningOtherPrintings(),
        });
        savedRows = saveImportedRows();
        server.use(OWNED_PRINTING_LOOKUP, WIZARD_LOOKUP);
        renderWithProviders(<CopyAvailabilityNote scryfallId="mind-stone" />);
        expect(
          await screen.findByText("2 of 2 free, 0 in other decks")
        ).toBeInTheDocument();
      });

      it("reads it at most twice for a 20-card text import, the owned-printing lookups included", async () => {
        const readsBefore = commitmentReads;

        await act(() =>
          importIntoDeck(TWENTY_CARD_IMPORT, deckImportActions())
        );

        expect(savedRows()).toBe(20);
        expect(ownedPrintingLookups).toBe(19);
        expect(
          await screen.findByText("1 of 2 free, 0 in other decks")
        ).toBeInTheDocument();
        expect(commitmentReads - readsBefore).toBeLessThanOrEqual(2);
      });

      it("reads it at most twice for a 20-card wizard import, the owned-printing lookups included", async () => {
        const readsBefore = commitmentReads;

        await act(() =>
          importCardsInBatches(
            [...NINETEEN_ARTIFACTS, MIND_STONE].map(({ name }) => ({
              name,
              category: "other",
              quantity: 1,
            })),
            {
              addDeckCard: useDeckStore.getState().addDeckCard,
              printingsByRule: async () => ({
                hasRule: false,
                byName: new Map(),
              }),
              onProgress: () => undefined,
              mayWrite: () => true,
            }
          )
        );

        expect(savedRows()).toBe(20);
        expect(ownedPrintingLookups).toBe(19);
        expect(
          await screen.findByText("1 of 2 free, 0 in other decks")
        ).toBeInTheDocument();
        expect(commitmentReads - readsBefore).toBeLessThanOrEqual(2);
      });
    });
  });

  describe("after a failed load", () => {
    beforeEach(() => {
      server.use(
        http.get(COMMITMENTS_ROUTE, () => {
          commitmentReads += 1;
          return HttpResponse.json(
            { error: "commitments-unavailable" },
            { status: 500 }
          );
        })
      );
    });

    it("asks once, however many rows mount, and shows no count", async () => {
      const { rerender } = renderWithProviders(
        <CopyAvailabilityNote scryfallId="mind-stone" />
      );
      await waitFor(() =>
        expect(useCopyCommitmentStore.getState().status).toBe("unavailable")
      );

      rerender(
        <>
          <CopyAvailabilityNote scryfallId="mind-stone" />
          <CopyAvailabilityNote scryfallId="mana-crypt" />
          <CopyAvailabilityNote scryfallId="arcane-signet" />
        </>
      );
      await waitFor(() =>
        expect(useCopyCommitmentStore.getState().status).not.toBe("loading")
      );

      expect(commitmentReads).toBe(1);
      expect(screen.queryByText(/free/)).not.toBeInTheDocument();
    });

    it("does not ask again for an edit saved during the back-off", async () => {
      renderWithProviders(<CopyAvailabilityNote scryfallId="mind-stone" />);
      await waitFor(() =>
        expect(useCopyCommitmentStore.getState().status).toBe("unavailable")
      );

      await act(() => useDeckStore.getState().removeCard("row-mind-stone"));
      await waitFor(() =>
        expect(useCopyCommitmentStore.getState().status).not.toBe("loading")
      );

      expect(commitmentReads).toBe(1);
      expect(screen.queryByText(/free/)).not.toBeInTheDocument();
    });
  });
});
