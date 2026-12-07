/**
 * The export dialog's Cockatrice row offers what the `.cod` file can add
 * (I-50 requirement 3.1 and the Destinations table): the deck description in
 * its comments and the Considering cards in its maybeboard. Each choice shows
 * only when the deck has something to add, starts unticked, and changes the
 * Cockatrice file alone, in the player's language.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { ExportModal } from "./ExportModal";

const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring" });
const COUNTERSPELL = aDeckCard({
  id: "counterspell",
  name: "Counterspell",
  quantity: 2,
  zone: "maybeboard",
});

const INCLUDE_DESCRIPTION =
  "Include the deck description in the Cockatrice file";
const INCLUDE_CONSIDERING =
  "Include the Considering cards in the Cockatrice file, in its maybeboard";

/** Copies the deck for Cockatrice and returns the clipboard text. */
async function copiedCockatriceFile(
  user: ReturnType<typeof userEvent.setup>
): Promise<string> {
  await user.click(screen.getByRole("button", { name: "Copy for Cockatrice" }));
  return navigator.clipboard.readText();
}

describe("ExportModal Cockatrice options", () => {
  it("offers to include the deck description, unticked, and the copied Cockatrice file carries it once ticked", async () => {
    const user = userEvent.setup();
    const deck: Deck = aDeck({
      name: "Described",
      description: "Artifacts & spells.",
      cards: [SOL_RING],
    });
    renderWithProviders(<ExportModal deck={deck} onClose={vi.fn()} />);

    const include = screen.getByRole("checkbox", { name: INCLUDE_DESCRIPTION });
    expect(include).not.toBeChecked();
    await user.click(include);

    expect(await copiedCockatriceFile(user)).toContain(
      "<comments>Artifacts &amp; spells.</comments>"
    );
  });

  it("offers to include the Considering cards, unticked; once ticked, Cockatrice writes them in its maybeboard and no longer lists them as left out, while Forge still does", async () => {
    const user = userEvent.setup();
    const deck: Deck = aDeck({
      name: "Maybe",
      cards: [SOL_RING, COUNTERSPELL],
    });
    renderWithProviders(<ExportModal deck={deck} onClose={vi.fn()} />);

    const include = screen.getByRole("checkbox", { name: INCLUDE_CONSIDERING });
    expect(include).not.toBeChecked();
    expect(
      screen.getByText("Cockatrice leaves out 2 cards")
    ).toBeInTheDocument();
    await user.click(include);

    expect(
      screen.queryByText("Cockatrice leaves out 2 cards")
    ).not.toBeInTheDocument();
    expect(screen.getByText("Forge leaves out 2 cards")).toBeInTheDocument();
    expect(await copiedCockatriceFile(user)).toContain(
      '<zone name="maybeboard">\n        <card number="2" name="Counterspell"/>\n    </zone>'
    );
  });

  it("offers neither choice for a deck with no description and no Considering card", () => {
    renderWithProviders(
      <ExportModal
        deck={aDeck({ name: "Plain", description: "  ", cards: [SOL_RING] })}
        onClose={vi.fn()}
      />
    );

    expect(
      screen.queryByRole("checkbox", { name: INCLUDE_DESCRIPTION })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: INCLUDE_CONSIDERING })
    ).not.toBeInTheDocument();
  });

  it("names both choices in French", () => {
    renderWithProviders(
      <ExportModal
        deck={aDeck({
          name: "Décrit",
          description: "Artefacts.",
          cards: [SOL_RING, COUNTERSPELL],
        })}
        onClose={vi.fn()}
      />,
      { locale: "fr" }
    );
    const dialog = screen.getByRole("dialog");

    expect(
      within(dialog).getByRole("checkbox", {
        name: "Inclure la description du deck dans le fichier Cockatrice",
      })
    ).not.toBeChecked();
    expect(
      within(dialog).getByRole("checkbox", {
        name: "Inclure les cartes À considérer dans le fichier Cockatrice, dans sa zone maybeboard",
      })
    ).not.toBeChecked();
  });
});
