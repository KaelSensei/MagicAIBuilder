/**
 * The export dialog says which play-online destinations nobody has tested
 * yet (I-50 requirement 5.5, AC-50-03): a destination whose `v1` fixture no
 * person has imported into its client reads "Not yet tested with <client>"
 * under its row, in the player's language, rather than promising success.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { ExportModal } from "./ExportModal";

const DECK: Deck = aDeck({
  name: "Untested Destinations",
  commander: aDeckCard({ id: "cmd", name: "Sidar Kondo of Jamuraa" }),
  cards: [aDeckCard({ id: "c1", name: "Sol Ring" })],
});

describe("ExportModal untested destinations", () => {
  it("says the MTGO file has not been tested with MTGO", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    expect(screen.getByText("Not yet tested with MTGO")).toBeInTheDocument();
  });

  // I-50 requirement 3's destinations; the deck sites' exports and plain
  // text stay I-10's (3.7) and promise nothing new.
  it("labels each play-online destination, and none of the deck sites or plain text", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    expect(
      screen
        .getAllByText(/^Not yet tested with /)
        .map((line) => line.textContent)
    ).toEqual([
      "Not yet tested with MTG Arena",
      "Not yet tested with MTGO",
      "Not yet tested with Cockatrice",
      "Not yet tested with XMage",
      "Not yet tested with Forge",
      "Not yet tested with Tabletop Simulator",
      "Not yet tested with TableCommander",
    ]);
  });

  it("says it in French", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />, {
      locale: "fr",
    });

    expect(screen.getByText("Pas encore testé avec MTGO")).toBeInTheDocument();
  });
});
