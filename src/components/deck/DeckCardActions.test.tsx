/** The way from a deck of the list to its completion page (I-76 slice 8, first part). */
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DeckFormat } from "@/lib/deck/formats";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { DeckCardActions } from "./DeckCardActions";

const renderActions = (format: DeckFormat) =>
  renderWithProviders(
    <DeckCardActions
      deck={aDeck({ id: "deck-1", name: "Talrand", format })}
      placement="row"
      onDelete={vi.fn()}
      onDuplicate={vi.fn()}
      isDeleting={false}
      isDuplicating={false}
    />
  );

const NAME = "Complete Talrand from your collection";

describe("DeckCardActions", () => {
  it("leads from a Commander deck to its completion page", () => {
    renderActions("commander");

    expect(screen.getByRole("link", { name: NAME })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/decks\/deck-1\/complete$/)
    );
  });

  it("offers it for no other format", () => {
    renderActions("modern");

    expect(screen.queryByRole("link", { name: NAME })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Duplicate Talrand" })
    ).toBeInTheDocument();
  });
});
