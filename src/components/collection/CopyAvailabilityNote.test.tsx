/**
 * I-16 slice 6: search and deck rows say how many copies are free and how
 * many are in other decks, and they say nothing when that is unknown.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { CopyAvailabilityNote } from "@/components/collection/CopyAvailabilityNote";
import { useCopyCommitmentStore } from "@/lib/collection/copy-commitment-store";
import type { PrintingCommitment } from "@/lib/collection/commitment-index";
import { useDeckStore } from "@/lib/deck/store";
import { renderWithIntl } from "@/test/render-with-intl";
import { renderWithProviders } from "@/test/render";

const SOL: PrintingCommitment = {
  scryfallId: "sol-ring",
  owned: 3,
  committed: 2,
  free: 1,
  decks: [{ deckId: "deck-a", deckName: "Artifacts", quantity: 2 }],
};

beforeEach(() => {
  useCopyCommitmentStore.setState({ status: "ready", byId: new Map() });
  useDeckStore.setState({ activeDeckId: null });
  vi.stubGlobal("fetch", vi.fn());
});

describe("CopyAvailabilityNote", () => {
  it("shows how many copies are free and how many are in other decks", () => {
    useCopyCommitmentStore.setState({
      status: "ready",
      byId: new Map([[SOL.scryfallId, SOL]]),
    });

    renderWithIntl(<CopyAvailabilityNote scryfallId="sol-ring" />);

    expect(screen.getByText("1 of 3 free, 2 in other decks")).toBeInTheDocument();
  });

  it("leaves the open deck out of the other-decks count", () => {
    useDeckStore.setState({ activeDeckId: "deck-a" });
    useCopyCommitmentStore.setState({
      status: "ready",
      byId: new Map([[SOL.scryfallId, SOL]]),
    });

    renderWithIntl(<CopyAvailabilityNote scryfallId="sol-ring" />);

    expect(screen.getByText("1 of 3 free, 0 in other decks")).toBeInTheDocument();
  });

  it("shows the French line", () => {
    useCopyCommitmentStore.setState({
      status: "ready",
      byId: new Map([[SOL.scryfallId, SOL]]),
    });

    renderWithIntl(<CopyAvailabilityNote scryfallId="sol-ring" />, { locale: "fr" });

    expect(screen.getByText("1 sur 3 libre, 2 dans d'autres decks")).toBeInTheDocument();
  });

  describe.each([
    {
      locale: "en",
      lines: [
        "0 of 2 free, 2 in other decks",
        "1 of 2 free, 1 in another deck",
        "2 of 2 free, 0 in other decks",
      ],
    },
    {
      locale: "fr",
      lines: [
        "0 sur 2 libre, 2 dans d'autres decks",
        "1 sur 2 libre, 1 dans un autre deck",
        "2 sur 2 libres, 0 dans d'autres decks",
      ],
    },
  ] as const)("in $locale", ({ locale, lines }) => {
    /** Two owned copies, `committed` of them in deck-a, no deck open. */
    function twoOwnedWith(committed: number): PrintingCommitment {
      return {
        scryfallId: "sol-ring",
        owned: 2,
        committed,
        free: 2 - committed,
        decks:
          committed === 0
            ? []
            : [
                {
                  deckId: "deck-a",
                  deckName: "Artifacts",
                  quantity: committed,
                },
              ],
      };
    }

    it.each([
      { committed: 2, line: lines[0] },
      { committed: 1, line: lines[1] },
      { committed: 0, line: lines[2] },
    ])("agrees in number with each count: $line", ({ committed, line }) => {
      useCopyCommitmentStore.setState({
        status: "ready",
        byId: new Map([["sol-ring", twoOwnedWith(committed)]]),
      });

      renderWithProviders(<CopyAvailabilityNote scryfallId="sol-ring" />, {
        locale,
      });

      expect(screen.getByText(line)).toBeInTheDocument();
    });
  });

  it("does not invent a zero line when the printing is absent or the load failed", () => {
    const { rerender } = renderWithIntl(<CopyAvailabilityNote scryfallId="sol-ring" />);
    expect(screen.queryByText(/free/)).not.toBeInTheDocument();

    useCopyCommitmentStore.setState({ status: "unavailable", byId: new Map() });
    rerender(<CopyAvailabilityNote scryfallId="sol-ring" />);
    expect(screen.queryByText(/0 of 0/)).not.toBeInTheDocument();
  });
});
