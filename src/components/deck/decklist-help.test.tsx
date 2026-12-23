/**
 * Bulk Edit and the import dialog explain the text they read with the open
 * deck's format in mind: a format without a commander (CR 903.3) shows a list
 * with a sideboard, and is not told to add a Commander header.
 *
 * Sociable: the real dialogs, deck store and catalogs; no request is sent.
 */
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DeckFormat } from "@/lib/deck/formats";
import { useDeckStore } from "@/lib/deck/store";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { BulkEditModal } from "./BulkEditModal";
import { ImportDialog } from "./ImportDialog";

beforeEach(() => useDeckStore.setState(useDeckStore.getInitialState(), true));

/** Opens a deck of this format in the store, as the builder does. */
function openDeck(format: DeckFormat) {
  const deck = aDeck({ format });
  useDeckStore.setState({ activeDeckId: deck.id, decks: { [deck.id]: deck } });
  return deck;
}

function openBulkEdit(format: DeckFormat, locale: TestLocale = "en"): void {
  renderWithProviders(
    <BulkEditModal deck={openDeck(format)} open onOpenChange={vi.fn()} />,
    { locale }
  );
}

function openImport(format: DeckFormat, locale: TestLocale = "en"): void {
  openDeck(format);
  renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />, { locale });
}

const DIALOGS = [
  ["Bulk Edit", openBulkEdit],
  ["the import dialog", openImport],
] as const;

describe.each(DIALOGS)("the decklist help of %s", (_name, open) => {
  it("shows a list with a sideboard and speaks of no commander in Modern", () => {
    open("modern");

    const field = screen.getByRole("textbox", { name: /^Decklist/ });
    expect(field).toHaveAttribute(
      "placeholder",
      expect.stringContaining("Sideboard\n3 Negate")
    );
    expect(field).not.toHaveAttribute(
      "placeholder",
      expect.stringMatching(/commander/i)
    );
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      /Add a Sideboard section header/
    );
    expect(screen.getByRole("dialog")).not.toHaveAccessibleDescription(
      /commander/i
    );
  });

  it("says so in French in Pauper", () => {
    open("pauper", "fr");

    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      /Ajoutez un en-tête Sideboard pour votre réserve\./
    );
  });

  it("still shows how to name the commander in Commander", () => {
    open("commander");

    expect(screen.getByRole("textbox", { name: /^Decklist/ })).toHaveAttribute(
      "placeholder",
      expect.stringMatching(/^Commander\n1 Atraxa/)
    );
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      /Add a Commander section header/
    );
  });
});

it("shows the Commander sample in the import dialog while no deck is open", () => {
  renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />);

  expect(screen.getByRole("textbox", { name: /^Decklist/ })).toHaveAttribute(
    "placeholder",
    expect.stringMatching(/^Commander\n/)
  );
});
