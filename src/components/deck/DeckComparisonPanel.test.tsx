import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { renderWithProviders } from "@/test/render";
import { renderWithIntl } from "@/test/render-with-intl";
import { DeckComparisonPanel } from "./DeckComparisonPanel";

const { mockFetchDeck } = vi.hoisted(() => ({ mockFetchDeck: vi.fn() }));
vi.mock(import("@/lib/db/deck-api"), () => ({ fetchDeck: mockFetchDeck }));

describe("DeckComparisonPanel", () => {
  beforeEach(() => mockFetchDeck.mockReset());

  it("hides a comparison when a selected deck changes", async () => {
    mockFetchDeck.mockResolvedValue({ cards: [] });
    renderWithIntl(
      <DeckComparisonPanel
        decks={[
          { id: "deck-a", name: "Control" },
          { id: "deck-b", name: "Midrange" },
          { id: "deck-c", name: "Combo" },
        ]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Compare decks" }));
    expect(await screen.findByText("0 shared cards")).toBeDefined();
    fireEvent.change(screen.getByLabelText("Second deck"), {
      target: { value: "deck-c" },
    });
    expect(screen.queryByText("0 shared cards")).toBeNull();
  });

  it("names a card the second deck holds in another zone, and no zone otherwise", async () => {
    const decks = [
      { id: "deck-a", name: "Control" },
      { id: "deck-b", name: "Midrange" },
    ];
    mockFetchDeck
      .mockResolvedValueOnce({ cards: [aDeckCard({ name: "Sol Ring" })] })
      .mockResolvedValueOnce({
        cards: [aDeckCard({ name: "Sol Ring", zone: "sideboard" })],
      })
      .mockResolvedValue({ cards: [aDeckCard({ name: "Sol Ring" })] });
    renderWithIntl(<DeckComparisonPanel decks={decks} />);

    fireEvent.click(screen.getByRole("button", { name: "Compare decks" }));
    expect(await screen.findByText("Moved to another zone")).toBeDefined();
    expect(screen.getByText("Main deck, then Sideboard")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Compare decks" }));
    await waitFor(() =>
      expect(screen.queryByText("Moved to another zone")).toBeNull()
    );
  });

  it("ignores a comparison response after the selected deck changes", async () => {
    let resolvePending: ((value: { cards: [] }) => void) | undefined;
    mockFetchDeck
      .mockResolvedValueOnce({ cards: [] })
      .mockImplementationOnce(
        () =>
          new Promise<{ cards: [] }>((resolve) => {
            resolvePending = resolve;
          })
      );
    renderWithIntl(
      <DeckComparisonPanel
        decks={[
          { id: "deck-a", name: "Control" },
          { id: "deck-b", name: "Midrange" },
          { id: "deck-c", name: "Combo" },
        ]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Compare decks" }));
    await waitFor(() => expect(mockFetchDeck).toHaveBeenCalledTimes(2));
    fireEvent.change(screen.getByLabelText("Second deck"), {
      target: { value: "deck-c" },
    });
    await act(async () => resolvePending?.({ cards: [] }));

    expect(screen.queryByText("0 shared cards")).toBeNull();
  });

  it("loads both selected decks and shows their differences", async () => {
    mockFetchDeck
      .mockResolvedValueOnce({
        cards: [
          {
            name: "Sol Ring",
            scryfallId: "sol-ring",
            quantity: 1,
            cmc: 1,
            price: 2,
            colorIdentity: [],
            category: "ramp",
          },
          {
            name: "Counterspell",
            scryfallId: "counterspell",
            quantity: 1,
            cmc: 2,
            price: 1,
            colorIdentity: ["U"],
            category: "draw",
          },
        ],
      })
      .mockResolvedValueOnce({
        cards: [
          {
            name: "Sol Ring",
            scryfallId: "sol-ring",
            quantity: 1,
            cmc: 1,
            price: 2,
            colorIdentity: [],
            category: "ramp",
          },
          {
            name: "Swords to Plowshares",
            scryfallId: "swords",
            quantity: 1,
            cmc: 1,
            price: 3,
            colorIdentity: ["W"],
            category: "removal",
          },
        ],
      });

    renderWithIntl(
      <DeckComparisonPanel
        decks={[
          { id: "deck-a", name: "Control" },
          { id: "deck-b", name: "Midrange" },
        ]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Compare decks" }));

    await waitFor(() => expect(mockFetchDeck).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("Counterspell")).toBeDefined();
    expect(screen.getByText("Swords to Plowshares")).toBeDefined();
    expect(screen.getByText("1 shared card")).toBeDefined();
    expect(screen.getByText("Average mana value")).toBeDefined();
    expect(screen.getByText("1.5 → 1")).toBeDefined();
    expect(screen.getByText("Estimated price")).toBeDefined();
    expect(screen.getByText("$3.00 → $5.00")).toBeDefined();
    expect(screen.getByText("Unique colors")).toBeDefined();
    expect(screen.getByText("U → W")).toBeDefined();
    expect(screen.getByText("Role differences")).toBeDefined();
    expect(screen.getByText("Card draw")).toBeDefined();
    expect(screen.getByText("1 → 0")).toBeDefined();
    expect(screen.getByText("Removal")).toBeDefined();
    expect(screen.getByText("0 → 1")).toBeDefined();
  });

  it("prices each deck without its Sideboard and Considering cards", async () => {
    const decksById = new Map([
      [
        "deck-a",
        [
          aDeckCard({ id: "sol-ring", name: "Sol Ring", price: 2 }),
          aDeckCard({
            id: "rest",
            name: "Rest in Peace",
            price: 7,
            zone: "sideboard",
          }),
        ],
      ],
      [
        "deck-b",
        [
          aDeckCard({ id: "signet", name: "Arcane Signet", price: 1 }),
          aDeckCard({
            id: "cyclonic",
            name: "Cyclonic Rift",
            price: 30,
            zone: "maybeboard",
          }),
        ],
      ],
    ]);
    renderWithProviders(
      <DeckComparisonPanel
        decks={[
          { id: "deck-a", name: "Control" },
          { id: "deck-b", name: "Midrange" },
        ]}
        loadDeck={async (id) => ({ cards: decksById.get(id) ?? [] })}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Compare decks" }));

    expect(await screen.findByText("$2.00 → $1.00")).toBeDefined();
  });

  // I-117 requirements 1.2 and 6.1: beside two long deck names the title had no
  // room left, on a tablet and in a commander page's column, and lay under the
  // first choice; the controls were 36 and 38 px high.
  it("keeps its title out of the row of its choices, which share the width, a thumb high", async () => {
    mockFetchDeck.mockResolvedValue({
      cards: [aDeckCard({ id: "ring", name: "Sol Ring" })],
    });
    renderWithProviders(
      <DeckComparisonPanel
        decks={[
          { id: "deck-a", name: "Control" },
          { id: "deck-b", name: "Midrange" },
        ]}
      />
    );
    const compare = screen.getByRole("button", { name: "Compare decks" });

    const choices = screen.getAllByRole("combobox");
    expect(compare.parentElement).toContainElement(choices[0]);
    expect(compare.parentElement).not.toContainElement(
      screen.getByRole("heading", { name: "Compare decks" })
    );
    for (const choice of choices) {
      expect(choice.closest("label")).toHaveClass("min-w-0", "sm:flex-1");
    }
    for (const control of [compare, ...choices]) {
      expect(control).toHaveClass(TOUCH_MIN_HEIGHT);
    }

    fireEvent.click(compare);
    const copies = await screen.findAllByRole("button", { name: /^Copy/ });
    for (const copy of copies) {
      expect(copy).toHaveClass(TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH);
    }
  });
});
