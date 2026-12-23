import { describe, it, expect, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/render-with-intl";
import { SecondaryZoneContent } from "./SecondaryZoneContent";
import type { DeckCard } from "@/lib/deck/types";

vi.mock("@dnd-kit/core", () => ({
  useDroppable: () => ({ setNodeRef: vi.fn(), isOver: false }),
}));

function card(id: string, name: string): DeckCard {
  return {
    id, name, manaCost: "{1}", cmc: 1, typeLine: "Artifact",
    oracleText: "", colorIdentity: [], isGameChanger: false,
    isBanned: false, price: null, imageUri: "https://cards.scryfall.io/normal/front/a/b/card.jpg", artCropUri: "",
    category: "artifact", quantity: 1, zone: "sideboard", scryfallId: id,
  };
}

const baseProps = {
  format: "commander" as const,
  cards: [card("c1", "Sol Ring")],
  viewMode: "list" as const,
  gridCols: 4,
  onRemoveCard: vi.fn(),
  moveCardToZone: vi.fn(),
};

describe("SecondaryZoneContent", () => {
  it("shows the zone's own empty message rather than a generic one", () => {
    renderWithIntl(
      <SecondaryZoneContent {...baseProps} zone="maybeboard" cards={[]} />
    );
    expect(screen.getByText(/considering/i)).toBeInTheDocument();
  });

  /**
   * The move buttons are the zone-dependent part: a card can always go to the
   * main deck, and otherwise to *the other* secondary zone — never to the one
   * it is already in.
   */
  describe("move targets", () => {
    it("offers both destinations in grid view without dragging", () => {
      const moveCardToZone = vi.fn();
      renderWithIntl(
        <SecondaryZoneContent
          {...baseProps}
          zone="sideboard"
          viewMode="grid"
          moveCardToZone={moveCardToZone}
        />
      );

      fireEvent.click(
        screen.getByRole("button", { name: "Move Sol Ring to Considering" })
      );

      expect(moveCardToZone).toHaveBeenCalledWith("c1", "maybeboard");
    });

    it("keeps grid move actions visible on touch devices", () => {
      renderWithIntl(
        <SecondaryZoneContent {...baseProps} zone="sideboard" viewMode="grid" />
      );

      expect(
        screen.getByRole("button", { name: "Move Sol Ring to Considering" }).parentElement
      ).toHaveClass("[@media(hover:none)]:opacity-100");
    });

    it("keeps list move actions visible on touch devices", () => {
      renderWithIntl(<SecondaryZoneContent {...baseProps} zone="sideboard" />);

      expect(
        screen.getByRole("button", { name: "Move Sol Ring to Considering" }).parentElement
      )
        .toHaveClass("[@media(hover:none)]:opacity-100");
    });

    it("offers main and considering from the sideboard", () => {
      renderWithIntl(<SecondaryZoneContent {...baseProps} zone="sideboard" />);

      expect(screen.getByText("→ Main")).toBeInTheDocument();
      expect(screen.getByText("→ Considering")).toBeInTheDocument();
      expect(screen.queryByText("→ Sideboard")).not.toBeInTheDocument();
    });

    it("offers main and sideboard from considering", () => {
      renderWithIntl(<SecondaryZoneContent {...baseProps} zone="maybeboard" />);

      expect(screen.getByText("→ Main")).toBeInTheDocument();
      expect(screen.getByText("→ Sideboard")).toBeInTheDocument();
      expect(screen.queryByText("→ Considering")).not.toBeInTheDocument();
    });

    // I-04 accessibility (AC-04-08; WCAG 2.2 SC 2.4.6 and 2.5.3): every card's
    // moves were named "Move to Considering" in grid view and "→ Considering"
    // in list view, so a screen reader listing the zone's buttons could not
    // tell which card each one moves. Each name keeps the button's visible
    // label, so a speech user can still say it.
    it("names a grid tile's moves after its card", () => {
      renderWithIntl(
        <SecondaryZoneContent {...baseProps} zone="sideboard" viewMode="grid" />
      );

      expect(
        screen.getByRole("button", { name: "Move Sol Ring to Main Deck" })
      ).toHaveTextContent("→ Main");
      expect(
        screen.getByRole("button", { name: "Move Sol Ring to Considering" })
      ).toHaveTextContent("→ Considering");
    });

    it("names a list row's moves after its card", () => {
      renderWithIntl(<SecondaryZoneContent {...baseProps} zone="maybeboard" />);

      expect(
        screen.getByRole("button", { name: "Move Sol Ring to Main Deck" })
      ).toHaveTextContent("→ Main");
      expect(
        screen.getByRole("button", { name: "Move Sol Ring to Sideboard" })
      ).toHaveTextContent("→ Sideboard");
    });

    it("names the moves in the player's language, around the zone's own French name", () => {
      renderWithIntl(<SecondaryZoneContent {...baseProps} zone="sideboard" />, {
        locale: "fr",
      });

      expect(
        screen.getByRole("button", {
          name: "Déplacer Sol Ring vers le deck principal",
        })
      ).toHaveTextContent("→ Principal");
      expect(
        screen.getByRole("button", { name: "Déplacer Sol Ring vers À considérer" })
      ).toHaveTextContent("→ À considérer");
    });

    it("moves the clicked card to the chosen zone", () => {
      const moveCardToZone = vi.fn();
      renderWithIntl(
        <SecondaryZoneContent {...baseProps} zone="sideboard" moveCardToZone={moveCardToZone} />
      );

      fireEvent.click(screen.getByText("→ Considering"));

      expect(moveCardToZone).toHaveBeenCalledWith("c1", "maybeboard");
    });
  });

  /**
   * I-04 accessibility bundle 5: the red "×" in a grid tile's top-left corner
   * takes the card out of the Sideboard or Considering zone.
   */
  describe("grid remove button", () => {
    // A touch screen has no hover, so a control revealed on hover alone never
    // appears there (WCAG 2.2 SC 2.4.7 and 2.5.8).
    it("stays visible on touch screens", () => {
      renderWithIntl(
        <SecondaryZoneContent {...baseProps} zone="sideboard" viewMode="grid" />
      );

      expect(screen.getByRole("button", { name: "Remove Sol Ring" }))
        .toHaveClass("[@media(hover:none)]:opacity-100");
    });

    // WCAG 2.2 SC 2.5.8: 24 px at least, and the 32 px of the main zone's and
    // the command zone's remove buttons on a screen without hover. It was 20 px.
    it("is a target of at least 24 px, and 32 px on touch screens", () => {
      renderWithIntl(
        <SecondaryZoneContent {...baseProps} zone="maybeboard" viewMode="grid" />
      );

      expect(screen.getByRole("button", { name: "Remove Sol Ring" })).toHaveClass(
        "h-6",
        "w-6",
        "[@media(hover:none)]:h-8",
        "[@media(hover:none)]:w-8"
      );
    });

    it("removes the tile's card", () => {
      const onRemoveCard = vi.fn();
      renderWithIntl(
        <SecondaryZoneContent
          {...baseProps}
          zone="sideboard"
          viewMode="grid"
          onRemoveCard={onRemoveCard}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: "Remove Sol Ring" }));

      expect(onRemoveCard).toHaveBeenCalledWith("c1");
    });
  });

  /**
   * I-04 accessibility bundle 5: the box in a grid tile's top-right corner, or
   * at the start of a list row, picks the card for the bulk actions above the
   * zone. It was 20 px (grid) or 16 px (list), hidden on touch screens, and
   * named in English in every locale.
   */
  describe.each(["grid", "list"] as const)("%s selection box", (viewMode) => {
    it("is named in the player's language", () => {
      renderWithIntl(
        <SecondaryZoneContent {...baseProps} zone="sideboard" viewMode={viewMode} />,
        { locale: "fr" }
      );

      expect(
        screen.getByRole("button", { name: "Sélectionner Sol Ring" })
      ).toHaveAttribute("aria-pressed", "false");
    });

    // A toggle button keeps its name and says its state through aria-pressed;
    // a name that flips to "Deselect" while pressed reads as a double negative
    // (WAI-ARIA APG, button pattern,
    // https://www.w3.org/WAI/ARIA/apg/patterns/button/, read 2026-12-04).
    it("keeps its name once pressed", () => {
      renderWithIntl(
        <SecondaryZoneContent {...baseProps} zone="maybeboard" viewMode={viewMode} />
      );

      fireEvent.click(screen.getByRole("button", { name: "Select Sol Ring" }));

      expect(
        screen.getByRole("button", { name: "Select Sol Ring" })
      ).toHaveAttribute("aria-pressed", "true");
    });

    // A touch screen has no hover, so a box revealed on hover alone never
    // appears there (WCAG 2.2 SC 2.4.7).
    it("stays visible on touch screens", () => {
      renderWithIntl(
        <SecondaryZoneContent {...baseProps} zone="sideboard" viewMode={viewMode} />
      );

      expect(screen.getByRole("button", { name: "Select Sol Ring" })).toHaveClass(
        "[@media(hover:none)]:opacity-100"
      );
    });

    // WCAG 2.2 SC 2.5.8: 24 px at least, and the 32 px of the zone's other
    // buttons on a screen without hover.
    it("is a target of at least 24 px, and 32 px on touch screens", () => {
      renderWithIntl(
        <SecondaryZoneContent {...baseProps} zone="sideboard" viewMode={viewMode} />
      );

      expect(screen.getByRole("button", { name: "Select Sol Ring" })).toHaveClass(
        "h-6",
        "w-6",
        "[@media(hover:none)]:h-8",
        "[@media(hover:none)]:w-8"
      );
    });
  });

  it("renders every card in the zone", () => {
    renderWithIntl(
      <SecondaryZoneContent
        {...baseProps}
        zone="sideboard"
        cards={[card("c1", "Sol Ring"), card("c2", "Counterspell")]}
      />
    );

    expect(screen.getByText("Sol Ring")).toBeInTheDocument();
    expect(screen.getByText("Counterspell")).toBeInTheDocument();
  });
});
