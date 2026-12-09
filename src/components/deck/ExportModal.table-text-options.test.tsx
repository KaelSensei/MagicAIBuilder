/**
 * The export dialog's TableCommander row offers what the table text can add
 * (I-50 requirement 3.6 and the Destinations table, "Sideboard only if
 * ticked"): the sideboard, under a `Sideboard` heading. The choice shows only
 * when the deck has a sideboard card besides its companion, starts unticked,
 * and changes the table text alone, in the player's language.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { ExportModal } from "./ExportModal";

const SIDAR = aDeckCard({ id: "sidar", name: "Sidar Kondo of Jamuraa" });
const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring" });
const NEGATE = aDeckCard({
  id: "negate",
  name: "Negate",
  quantity: 2,
  zone: "sideboard",
});

const INCLUDE_SIDEBOARD = "Include the sideboard in the TableCommander text";

describe("ExportModal table text options", () => {
  it("offers to include the sideboard, unticked; once ticked, the copied TableCommander text carries it under Sideboard and no longer lists it as left out, while MTG Arena still does", async () => {
    const user = userEvent.setup();
    const deck: Deck = aDeck({
      name: "Sided",
      commander: SIDAR,
      cards: [SOL_RING, NEGATE],
    });
    renderWithProviders(<ExportModal deck={deck} onClose={vi.fn()} />);

    const include = screen.getByRole("checkbox", { name: INCLUDE_SIDEBOARD });
    expect(include).not.toBeChecked();
    expect(
      screen.getByText("TableCommander leaves out 2 cards")
    ).toBeInTheDocument();
    await user.click(include);

    expect(
      screen.queryByText("TableCommander leaves out 2 cards")
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("MTG Arena leaves out 2 cards")
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Copy for TableCommander" })
    );
    expect(await navigator.clipboard.readText()).toBe(
      [
        "Commander",
        "1 Sidar Kondo of Jamuraa",
        "",
        "Deck",
        "1 Sol Ring",
        "",
        "Sideboard",
        "2 Negate",
      ].join("\n")
    );
  });

  // The text writes the companion under Companion, so a sideboard row holding
  // it adds nothing: the choice would change no byte.
  it.each([
    ["no sideboard card", aDeck({ name: "Plain", cards: [SOL_RING] })],
    [
      "a sideboard that holds only its companion",
      aDeck({
        name: "Lurrus",
        companion: aDeckCard({ id: "lurrus", name: "Lurrus of the Dream-Den" }),
        cards: [
          SOL_RING,
          aDeckCard({
            id: "lurrus-side",
            name: "Lurrus of the Dream-Den",
            zone: "sideboard",
          }),
        ],
      }),
    ],
  ])("offers no sideboard choice for a deck with %s", (_case, deck) => {
    renderWithProviders(<ExportModal deck={deck} onClose={vi.fn()} />);

    expect(
      screen.queryByRole("checkbox", { name: INCLUDE_SIDEBOARD })
    ).not.toBeInTheDocument();
  });

  it("names the sideboard choice in French", () => {
    renderWithProviders(
      <ExportModal
        deck={aDeck({ name: "Réserve", cards: [SOL_RING, NEGATE] })}
        onClose={vi.fn()}
      />,
      { locale: "fr" }
    );

    expect(
      screen.getByRole("checkbox", {
        name: "Inclure la réserve dans le texte TableCommander",
      })
    ).not.toBeChecked();
  });
});
