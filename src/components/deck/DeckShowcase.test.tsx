/**
 * The frame of a deck someone else reads: the command zone whole beside the
 * list, and the card under the pointer in the commander's place.
 *
 * Sociable: the real list, card images and catalogs.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { DeckShowcase } from "./DeckShowcase";
import type { ReadOnlyCard } from "./ReadOnlyCardGroups";

/** A card row with its own image. */
function aRow(
  name: string,
  overrides: Partial<ReadOnlyCard> = {}
): ReadOnlyCard {
  return {
    id: `row-${name}`,
    name,
    category: "artifact",
    quantity: 1,
    zone: "main",
    manaCost: "",
    imageUri: `https://cards.scryfall.io/grid/front/${encodeURIComponent(name)}.webp`,
    isGameChanger: false,
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

const THRASIOS = aRow("Thrasios, Triton Hero", { category: "commander" });
const TYMNA = aRow("Tymna the Weaver", { category: "commander" });
const SOL_RING = aRow("Sol Ring");
const MANA_VAULT = aRow("Mana Vault", { imageUri: "" });

/** Renders the frame and returns a player's pointer. */
function renderShowcase(commandZone: readonly ReadOnlyCard[]) {
  renderWithIntl(
    <DeckShowcase
      deck={{ name: "Thrasios Tymna", format: "commander" }}
      commandZone={commandZone}
      cards={[SOL_RING, MANA_VAULT]}
      header={<h1>Thrasios Tymna</h1>}
      actions={<button type="button">Fork this deck</button>}
    >
      <p>What follows the list</p>
    </DeckShowcase>
  );
  return userEvent.setup();
}

/** The cards drawn beside the list, in order. */
function cardsBeside(): readonly (string | null)[] {
  return within(screen.getByRole("complementary"))
    .queryAllByRole("img")
    .map((card) => card.getAttribute("alt"));
}

describe("DeckShowcase", () => {
  // The browser remembers the view a reader chose; each test opens on the list.
  beforeEach(() => {
    localStorage.clear();
  });

  it("draws the commander and its partner whole beside the list", () => {
    renderShowcase([THRASIOS, TYMNA]);

    expect(cardsBeside()).toEqual([
      "Thrasios, Triton Hero",
      "Tymna the Weaver",
    ]);
  });

  it("loads the command zone's images first, without waiting for the layout", () => {
    renderShowcase([THRASIOS, TYMNA]);

    const cards = within(screen.getByRole("complementary")).getAllByRole("img");
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(card).toHaveAttribute("loading", "eager");
      expect(card).toHaveAttribute("fetchpriority", "high");
    }
  });

  it("leaves the images of the card view to load as the reader reaches them", async () => {
    const player = renderShowcase([THRASIOS]);

    await player.click(screen.getByRole("button", { name: "Card view" }));

    const inTheList = screen.getByRole("img", { name: "Sol Ring" });
    expect(inTheList).toHaveAttribute("loading", "lazy");
    expect(inTheList).not.toHaveAttribute("fetchpriority");
  });

  it("shows the card under the pointer in the commander's place, then the commander again", async () => {
    const player = renderShowcase([THRASIOS, TYMNA]);

    await player.hover(screen.getByText("Sol Ring"));
    expect(cardsBeside()).toEqual(["Sol Ring", "Tymna the Weaver"]);

    await player.unhover(screen.getByText("Sol Ring"));
    expect(cardsBeside()).toEqual([
      "Thrasios, Triton Hero",
      "Tymna the Weaver",
    ]);
  });

  it("keeps the commander while the pointer is on a card saved without an image", async () => {
    const player = renderShowcase([THRASIOS]);

    await player.hover(screen.getByText("Mana Vault"));

    expect(cardsBeside()).toEqual(["Thrasios, Triton Hero"]);
  });

  it("shows a deck without a command zone its cards the same way, with no empty place before", async () => {
    const player = renderShowcase([]);
    const aside = screen.getByRole("complementary");
    expect(aside.textContent).toBe("Fork this deck");
    expect(cardsBeside()).toEqual([]);

    await player.hover(screen.getByText("Sol Ring"));

    expect(cardsBeside()).toEqual(["Sol Ring"]);
  });

  it("leaves the actions of a deck without a command zone where they are when a card appears", async () => {
    const player = renderShowcase([]);

    await player.hover(screen.getByText("Sol Ring"));

    expect(
      screen
        .getByRole("button", { name: "Fork this deck" })
        .compareDocumentPosition(screen.getByRole("img", { name: "Sol Ring" }))
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("keeps the actions under the commander when the deck has one", () => {
    renderShowcase([THRASIOS]);

    expect(
      screen
        .getByRole("img", { name: "Thrasios, Triton Hero" })
        .compareDocumentPosition(
          screen.getByRole("button", { name: "Fork this deck" })
        )
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("reads in the order title, commander and actions, list, then what follows it", () => {
    renderShowcase([THRASIOS]);

    const parts = [
      screen.getByRole("heading", { level: 1 }),
      screen.getByRole("complementary"),
      screen.getByText("Sol Ring"),
      screen.getByText("What follows the list"),
    ];

    for (const [index, part] of parts.slice(1).entries()) {
      expect(parts[index].compareDocumentPosition(part)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING
      );
    }
  });
});
