import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";

import { aScryfallCard } from "@/test/builders/scryfall";
import { HIDES_FOCUS_OUTLINE } from "@/test/focus-outline";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { PrintingSelectorModal } from "./PrintingSelectorModal";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { useCollectionStore } from "@/lib/collection/store";
import type { CollectionCard } from "@/lib/collection/types";

const printingsResult = vi.hoisted(() => ({
  current: { data: undefined as { data: ScryfallCard[] } | undefined, isLoading: false },
}));

vi.mock("@/hooks/useCardPrintings", () => ({
  useCardPrintings: () => printingsResult.current,
}));

// Renders a next/image; irrelevant to the text assertions here.
vi.mock("next/image", () => ({ default: () => null }));

function makeCard(overrides: Partial<ScryfallCard> = {}): ScryfallCard {
  return aScryfallCard({
    id: "en-1",
    name: "Lightning Bolt",
    cmc: 1,
    type_line: "Instant",
    oracle_text: "Lightning Bolt deals 3 damage to any target.",
    color_identity: ["R"],
    lang: "en",
    set: "m10",
    set_name: "Magic 2010",
    ...overrides,
  });
}

const FRENCH_PRINTING = makeCard({
  id: "fr-1",
  lang: "fr",
  printed_name: "Foudre",
  printed_type_line: "Éphémère",
  printed_text: "Foudre inflige 3 blessures à n'importe quelle cible.",
});

function renderModal(
  card: ScryfallCard,
  onSelect = () => {},
  locale: TestLocale = "en"
) {
  return renderWithProviders(
    <PrintingSelectorModal
      card={card}
      onSelect={onSelect}
      onClose={() => {}}
    />,
    { locale }
  );
}

beforeEach(() => {
  printingsResult.current = { data: undefined, isLoading: false };
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
});

function ownedCard(scryfallId: string, quantity: number, foil: boolean): CollectionCard {
  return {
    id: `${scryfallId}-${foil}`,
    scryfallId,
    name: "Lightning Bolt",
    quantity,
    foil,
    condition: null,
    acquiredAt: null,
    price: null,
    imageUri: "",
    createdAt: new Date(0),
  };
}

describe("PrintingSelectorModal", () => {
  // Design audit S1: a printing tile hid its outline on focus, so a keyboard
  // player could not see which printing had focus.
  it("leaves the app's focus outline visible on every printing tile", () => {
    printingsResult.current = {
      data: { data: [makeCard(), FRENCH_PRINTING] },
      isLoading: false,
    };
    renderModal(makeCard());

    const tiles = screen.getAllByRole("button", { name: /^(Lightning Bolt|Foudre) — / });
    expect(tiles).toHaveLength(2);
    for (const tile of tiles) {
      expect(tile.className).not.toMatch(HIDES_FOCUS_OUTLINE);
    }
  });

  it("shows the English text of an English printing", () => {
    renderModal(makeCard());
    expect(screen.getByText("Instant")).toBeDefined();
    expect(
      screen.getByText("Lightning Bolt deals 3 damage to any target.")
    ).toBeDefined();
  });

  it("labels a French printing price as USD without converting it", () => {
    renderModal(makeCard({ prices: { usd: "12.50" } }), () => {}, "fr");

    const prices = within(screen.getByRole("region", { name: "Prix Scryfall" }));
    expect(prices.getByText(/12,50\s+USD/u)).toBeDefined();
  });

  describe("Scryfall's two prices (I-96)", () => {
    it("shows the dollar and the euro amount side by side, each named as Scryfall's", () => {
      renderModal(makeCard({ prices: { usd: "12.50", eur: "11.20" } }));

      const prices = within(screen.getByRole("region", { name: "Scryfall prices" }));
      expect(prices.getByText(/^USD\s12\.50$/u)).toBeDefined();
      expect(prices.getByText(/^EUR\s11\.20$/u)).toBeDefined();
    });

    it("says Scryfall sent no euro amount instead of showing a zero or a converted one", () => {
      renderModal(makeCard({ prices: { usd: "12.50", eur: null } }));

      const prices = within(screen.getByRole("region", { name: "Scryfall prices" }));
      expect(prices.getByText(/^USD\s12\.50$/u)).toBeDefined();
      expect(prices.getByText("No EUR from Scryfall")).toBeDefined();
      expect(prices.queryByText(/EUR\s\d/u)).toBeNull();
    });

    it("says which amount is missing when Scryfall sent neither", () => {
      renderModal(makeCard({ prices: { usd: null, eur: null } }));

      const prices = within(screen.getByRole("region", { name: "Scryfall prices" }));
      expect(prices.getByText("No USD from Scryfall")).toBeDefined();
      expect(prices.getByText("No EUR from Scryfall")).toBeDefined();
    });

    it("uses the French catalogue strings and number format in French", () => {
      renderModal(makeCard({ prices: { usd: null, eur: "11.20" } }), () => {}, "fr");

      const prices = within(screen.getByRole("region", { name: "Prix Scryfall" }));
      expect(prices.getByText(/^11,20\sEUR$/u)).toBeDefined();
      expect(prices.getByText("Aucun prix en USD chez Scryfall")).toBeDefined();
    });
  });

  it("shows the printed text when the previewed printing is localised", () => {
    printingsResult.current = { data: { data: [FRENCH_PRINTING] }, isLoading: false };
    renderModal(FRENCH_PRINTING);
    expect(screen.getByText("Foudre")).toBeDefined();
    expect(screen.getByText("Éphémère")).toBeDefined();
    expect(
      screen.getByText("Foudre inflige 3 blessures à n'importe quelle cible.")
    ).toBeDefined();
  });

  it("reads the previewed printing rather than the card it was opened with", () => {
    // The modal opens on the English card but the list resolves to the French
    // printing; the text panel must follow the list, not the opening card.
    printingsResult.current = { data: { data: [FRENCH_PRINTING] }, isLoading: false };
    renderModal(makeCard({ id: "missing-from-list" }));
    // Scoped to the heading: the English oracle name still appears in the
    // printings list, which is correct — it is what the card is searchable by.
    expect(screen.getByRole("heading").textContent).toBe("Foudre");
  });

  it("falls back to the English fields when a printing carries no printed text", () => {
    const partial = makeCard({ id: "fr-2", lang: "fr", printed_name: "Foudre" });
    printingsResult.current = { data: { data: [partial] }, isLoading: false };
    renderModal(partial);
    expect(screen.getByText("Foudre")).toBeDefined();
    expect(screen.getByText("Instant")).toBeDefined();
  });

  it("labels an empty rules box instead of hardcoding English", () => {
    printingsResult.current = { data: undefined, isLoading: false };
    renderModal(makeCard({ oracle_text: undefined }));
    expect(screen.getByText("No text")).toBeDefined();
  });

  it("offers Oracle rulings for the previewed printing", () => {
    renderModal(makeCard());
    expect(screen.getByRole("button", { name: "Show rulings" })).toBeDefined();
  });

  it("places exact owned printings first and shows normal plus foil quantity", () => {
    const unowned = makeCard({ id: "unowned", set: "AAA", set_name: "First Set" });
    const owned = makeCard({ id: "owned", set: "BBB", set_name: "Second Set" });
    printingsResult.current = { data: { data: [unowned, owned] }, isLoading: false };
    useCollectionStore.setState({
      collectionCards: { owned: ownedCard("owned", 2, false) },
      collectionCardsFoil: { owned: ownedCard("owned", 1, true) },
    });

    renderModal(unowned);

    const printingButtons = screen.getAllByRole("button", { name: /Lightning Bolt —/ });
    expect(printingButtons.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Lightning Bolt — Second Set",
      "Lightning Bolt — First Set",
    ]);
    expect(screen.getByText("Owned (×3)")).toBeDefined();
  });

  it("does not replace the requested printing until the player chooses one", () => {
    const unowned = makeCard({ id: "unowned", set: "AAA", set_name: "First Set" });
    const owned = makeCard({ id: "owned", set: "BBB", set_name: "Second Set" });
    printingsResult.current = { data: { data: [unowned, owned] }, isLoading: false };
    useCollectionStore.setState({ collectionCards: { owned: ownedCard("owned", 1, false) } });
    const onSelect = vi.fn();

    renderModal(unowned, onSelect);

    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Lightning Bolt — First Set" }));
    expect(onSelect).toHaveBeenCalledWith(unowned);
  });

  it("filters to owned printings only after the player requests it", () => {
    const unowned = makeCard({ id: "unowned", set: "AAA", set_name: "First Set" });
    const owned = makeCard({ id: "owned", set: "BBB", set_name: "Second Set" });
    printingsResult.current = { data: { data: [unowned, owned] }, isLoading: false };
    useCollectionStore.setState({ collectionCards: { owned: ownedCard("owned", 1, false) } });
    const onSelect = vi.fn();

    renderModal(unowned, onSelect);
    fireEvent.click(screen.getByRole("button", { name: "Owned only" }));

    expect(screen.getByRole("button", { name: "Owned only" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Lightning Bolt — Second Set" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Lightning Bolt — First Set" })).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("explains an empty owned filter and lets the player show every printing again", () => {
    const unowned = makeCard({ id: "unowned", set: "AAA", set_name: "First Set" });
    printingsResult.current = { data: { data: [unowned] }, isLoading: false };

    renderModal(unowned);
    fireEvent.click(screen.getByRole("button", { name: "Owned only" }));

    expect(screen.getByText("No owned printings for this card.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Lightning Bolt — First Set" })).toBeNull();
    expect(screen.queryByText("First Set")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Owned only" }));
    expect(screen.getByRole("button", { name: "Lightning Bolt — First Set" })).toBeDefined();
  });
});

// I-117 requirement 5.1: on a phone the sheet stacks its body, so the printings list keeps the
// full width instead of ~100 px beside a fixed 16 rem column.
describe("PrintingSelectorModal on a phone", () => {
  it("stacks its body below sm and keeps the two columns from sm up", () => {
    renderModal(makeCard());

    const body = screen.getByTestId("printing-selector-body");
    expect(body).toHaveClass("flex-col", "overflow-y-auto", "sm:flex-row", "sm:overflow-hidden");
  });

  it("gives the card details the full width below sm and puts them after the printings", () => {
    renderModal(makeCard());

    const details = screen.getByTestId("printing-selector-details");
    expect(details).toHaveClass("w-full", "sm:w-64", "order-last", "sm:order-none");
    expect(details).not.toHaveClass("w-64");
  });

  it("still selects the printing the player taps", () => {
    const printing = makeCard({ id: "p1", set: "AAA", set_name: "First Set" });
    printingsResult.current = { data: { data: [printing] }, isLoading: false };
    const onSelect = vi.fn();

    renderModal(printing, onSelect);
    fireEvent.click(screen.getByRole("button", { name: "Lightning Bolt — First Set" }));

    expect(onSelect).toHaveBeenCalledWith(printing);
  });
});

describe("PrintingSelectorModal as a dialog", () => {
  it("is a dialog named by the card it shows", () => {
    renderWithProviders(
      <PrintingSelectorModal
        card={makeCard()}
        onSelect={() => {}}
        onClose={() => {}}
      />
    );

    expect(
      screen.getByRole("dialog", { name: "Lightning Bolt" })
    ).toBeInTheDocument();
  });

  it.each([
    ["en", "Close"],
    ["fr", "Fermer"],
  ] as const)("names its close button in %s", (locale, name) => {
    const onClose = vi.fn();
    renderWithProviders(
      <PrintingSelectorModal
        card={makeCard()}
        onSelect={() => {}}
        onClose={onClose}
      />,
      { locale }
    );

    fireEvent.click(screen.getByRole("button", { name }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
