/** The way from a deck of the list to its completion page (I-76 slice 8, first part). */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

  it("offers to save the deck for offline, under its name, in every format (I-19)", async () => {
    renderActions("modern");
    const action = screen.getByRole("button", {
      name: "Save Talrand for offline",
    });

    await userEvent.click(action);
    expect(
      await screen.findByRole("dialog", { name: "Read Talrand offline" })
    ).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(action).toHaveFocus());
  });

  it("does not offer it while the feature is switched off", () => {
    vi.stubEnv("NEXT_PUBLIC_OFFLINE_DECKS", "off");
    renderActions("modern");
    vi.unstubAllEnvs();

    expect(screen.queryByRole("button", { name: /offline/ })).toBeNull();
  });

  it("leads to the completion page from no other format", () => {
    renderActions("modern");

    expect(screen.queryByRole("link", { name: NAME })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Duplicate Talrand" })
    ).toBeInTheDocument();
  });
});
