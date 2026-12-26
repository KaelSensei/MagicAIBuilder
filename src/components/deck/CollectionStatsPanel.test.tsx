import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithIntl } from "@/test/render-with-intl";
import { useCollectionStore } from "@/lib/collection/store";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { CollectionStatsPanel } from "./CollectionStatsPanel";
import { ShoppingListModal } from "./ShoppingListModal";

vi.mock(import("next-auth/react"), () => ({
  useSession: () => ({
    data: { user: { id: "owner" }, expires: "2099-01-01T00:00:00.000Z" },
    status: "authenticated",
    update: vi.fn(),
  }),
}));

vi.mock(import("@/i18n/navigation"), () => import("@/test/i18n-navigation-stub"));

const card: DeckCard = {
  id: "sol-ring",
  scryfallId: "sol-ring",
  name: "Sol Ring",
  manaCost: "{1}",
  cmc: 1,
  typeLine: "Artifact",
  oracleText: "",
  colorIdentity: [],
  isGameChanger: false,
  isBanned: false,
  price: 1,
  imageUri: "",
  artCropUri: "",
  category: "artifact",
  quantity: 1,
  zone: "main",
};

const deck: Deck = {
  id: "deck-1",
  name: "Shared cards",
  commander: null,
  partner: null,
  companion: null,
  pairingType: "none",
  cards: [card],
  maybeboard: [],
  format: "commander",
  cardRowCount: 1,
  targetBracket: 1,
  manualBracket: null,
  budget: null,
  description: "",
  tags: [],
  shareToken: null,
  shareEnabled: false,
  isPublic: false,
  isAIGenerated: false,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

const initialCollectionState = useCollectionStore.getState();

afterEach(() => {
  cleanup();
  localStorage.clear();
  useCollectionStore.setState(initialCollectionState, true);
});

describe("CollectionStatsPanel", () => {
  it("renders collection progress and actions in French", () => {
    useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });

    renderWithIntl(<CollectionStatsPanel deck={deck} />, { locale: "fr" });
    fireEvent.click(screen.getByRole("button", { name: "Collection du deck 0/1" }));

    expect(screen.getByRole("button", { name: "Collection du deck 0/1" })).toBeInTheDocument();
    expect(screen.getByText("0 possédée · 1 manquante")).toBeInTheDocument();
    expect(screen.getByText("Coût des cartes manquantes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Liste d’achats (1 carte)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tout marquer comme possédé" })).toBeInTheDocument();
  });

  // The site stores a plan ("Proxy now") per printing, never a number of proxies.
  it("gives no count of proxies, which the site does not know", () => {
    useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });

    renderWithIntl(<CollectionStatsPanel deck={deck} />);
    fireEvent.click(screen.getByRole("button", { name: "Deck collection 0/1" }));

    expect(screen.getByText("0 owned · 1 missing")).toBeInTheDocument();
    expect(screen.queryByText(/prox/i)).not.toBeInTheDocument();
  });

  it("uses the French plural shopping-list label for multiple missing cards", () => {
    useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });

    renderWithIntl(<CollectionStatsPanel deck={{ ...deck, cards: [{ ...card, quantity: 2 }] }} />, { locale: "fr" });
    fireEvent.click(screen.getByRole("button", { name: "Collection du deck 0/2" }));

    expect(screen.getByRole("button", { name: "Liste d’achats (2 cartes)" })).toBeInTheDocument();
  });

  it("sends owners to collection management instead of resetting shared inventory", () => {
    const removeFromCollection = vi.fn();
    const updateQuantity = vi.fn();
    useCollectionStore.setState({
      collectionCards: {
        "sol-ring": {
          id: "owned-1",
          scryfallId: "sol-ring",
          name: "Sol Ring",
          quantity: 1,
          foil: false,
          condition: null,
          acquiredAt: null,
          price: 1,
          imageUri: "",
          createdAt: new Date("2026-01-01"),
        },
      },
      collectionCardsFoil: {},
      removeFromCollection,
      updateQuantity,
    });

    renderWithIntl(<CollectionStatsPanel deck={deck} />);
    fireEvent.click(screen.getByRole("button", { name: /collection/i }));

    expect(screen.getByRole("link", { name: /manage collection/i })).toHaveAttribute("href", "/collection");
    expect(screen.queryByRole("button", { name: /^reset$/i })).not.toBeInTheDocument();
    expect(useCollectionStore.getState().collectionCards["sol-ring"].quantity).toBe(1);
    expect(removeFromCollection).not.toHaveBeenCalled();
    expect(updateQuantity).not.toHaveBeenCalled();
  });

  it("opens the shopping list, and opens it again after a close", async () => {
    useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
    renderWithIntl(<CollectionStatsPanel deck={deck} />);
    fireEvent.click(screen.getByRole("button", { name: /collection/i }));
    const open = screen.getByRole("button", { name: "Shopping list (1 card)" });

    fireEvent.click(open);
    expect(await screen.findByRole("button", { name: "Copy buy-now list" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    fireEvent.click(open);
    expect(await screen.findByRole("button", { name: "Copy buy-now list" })).toBeInTheDocument();
  });

  it("does not present missing prices as a zero-dollar estimate", () => {
    useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
    renderWithIntl(<CollectionStatsPanel deck={{ ...deck, cards: [{ ...card, price: null }] }} />);
    fireEvent.click(screen.getByRole("button", { name: /collection/i }));

    expect(screen.getByText("Price unavailable")).toBeInTheDocument();
    expect(screen.queryByText(/\$0\.00/)).not.toBeInTheDocument();
  });
});

describe("ShoppingListModal", () => {
  it("does not present all-unpriced shopping lists as a zero-dollar total", () => {
    renderWithIntl(
      <ShoppingListModal
        deck={{ ...deck, cards: [{ ...card, price: null }] }}
        ownedQuantities={{}}
        ownerId="owner"
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText("Price unavailable")).toBeInTheDocument();
    expect(screen.queryByText(/\$0\.00/)).not.toBeInTheDocument();
  });

  it("excludes deferred cards from the buy-now total without changing the deck", () => {
    const laterCard = { ...card, price: 5 };
    const nowCard = { ...card, id: "arcane-signat", scryfallId: "arcane-signat", name: "Arcane Signet", price: 10 };
    const plannedDeck = { ...deck, cards: [laterCard, nowCard] };

    renderWithIntl(<ShoppingListModal deck={plannedDeck} ownedQuantities={{}} ownerId="owner" onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Buy later: Sol Ring" }));

    expect(screen.getByText("~$10.00")).toBeInTheDocument();
    expect(screen.queryByText(/\$15\.00/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy buy-now list" })).toBeEnabled();
    expect(plannedDeck.cards.map((entry) => entry.quantity)).toEqual([1, 1]);
  });

  it("disables buy-now exports when every missing card is deferred", () => {
    renderWithIntl(<ShoppingListModal deck={deck} ownedQuantities={{}} ownerId="owner" onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Buy later: Sol Ring" }));

    expect(screen.getByText("No cards planned for now")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy buy-now list" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Export buy-now CSV" })).toBeDisabled();
  });

  it("copies only cards planned for now", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const nowCard = { ...card, id: "arcane-signat", scryfallId: "arcane-signat", name: "Arcane Signet" };
    renderWithIntl(
      <ShoppingListModal deck={{ ...deck, cards: [card, nowCard] }} ownedQuantities={{}} ownerId="owner" onClose={vi.fn()} />
    );

    fireEvent.click(screen.getByRole("button", { name: "Buy later: Sol Ring" }));
    fireEvent.click(screen.getByRole("button", { name: "Copy buy-now list" }));

    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText.mock.calls[0]?.[0]).toContain("Arcane Signet");
    expect(writeText.mock.calls[0]?.[0]).not.toContain("Sol Ring");
  });

  it("starts in the reversible buy-now state before a saved intent is loaded", () => {
    renderWithIntl(<ShoppingListModal deck={deck} ownedQuantities={{}} ownerId="owner" onClose={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Proxy now: Sol Ring" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Buy later: Sol Ring" })).toBeInTheDocument();
  });

  it("keeps deferred printings separate across decks and owners", async () => {
    const { unmount } = renderWithIntl(
      <ShoppingListModal deck={deck} ownedQuantities={{}} ownerId="owner" onClose={vi.fn()} />
    );
    fireEvent.click(screen.getByRole("button", { name: "Buy later: Sol Ring" }));
    unmount();

    renderWithIntl(<ShoppingListModal deck={{ ...deck, id: "other-deck" }} ownedQuantities={{}} ownerId="owner" onClose={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Buy later: Sol Ring" })).toBeInTheDocument();
    cleanup();

    renderWithIntl(<ShoppingListModal deck={deck} ownedQuantities={{}} ownerId="other-owner" onClose={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Buy later: Sol Ring" })).toBeInTheDocument();
  });

  it("says the list was not copied, and to take the file, when the browser refuses", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: vi
          .fn()
          .mockRejectedValue(new DOMException("denied", "NotAllowedError")),
      },
    });
    renderWithIntl(<ShoppingListModal deck={deck} ownedQuantities={{}} ownerId="owner" onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy buy-now list" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not copy. Download the file instead."
    );
    expect(screen.getByRole("button", { name: "Copy buy-now list" })).toBeInTheDocument();
  });
});
