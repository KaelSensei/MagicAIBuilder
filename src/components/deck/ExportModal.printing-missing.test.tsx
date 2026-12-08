/**
 * The export dialog names the cards a target writes without a printing (I-50
 * requirement 1.2, "left without one"), and only once it has read the deck's
 * printings: until the read answers, every printing looks unknown. XMage
 * writes such a card with a `[?:N]` bracket, and finds it by name.
 *
 * MSW serves `GET /api/cards/platform` with the route's own answer
 * (`platformRouteStandIn`) over Sol Ring's Commander 2021 printing, C21 263
 * (https://scryfall.com/card/c21/263, read 2026-12-04), or holds the read
 * until the test answers it.
 */
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { platformRouteStandIn } from "@/lib/scryfall/testing/platform-route-handler";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { ExportModal } from "./ExportModal";

const SOL_RING_ID = "4cbc6901-6a4a-4d0a-83ea-7eefa3b35021";

const DECK: Deck = aDeck({
  name: "Artifacts",
  cards: [
    aDeckCard({ id: "sol-ring", name: "Sol Ring", scryfallId: SOL_RING_ID }),
  ],
});

const server = setupMsw(
  platformRouteStandIn(
    [
      aScryfallCard({
        id: SOL_RING_ID,
        name: "Sol Ring",
        set: "c21",
        collector_number: "263",
      }),
    ],
    [{ code: "c21", arena_code: null, mtgo_code: "c21" }]
  ).handler
);

const XMAGE_PRINTING_MISSING =
  "1 card written without a printing; XMage picks one by card name";

/**
 * Holds the printings read until the returned function lets it go, then
 * answers it with a failure, whenever the request arrives.
 */
function holdTheRead(): () => void {
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get("*/api/cards/platform", async () => {
      await released;
      return HttpResponse.json(
        { error: "platform-unavailable" },
        { status: 500 }
      );
    })
  );
  return release;
}

describe("ExportModal cards written without a printing", () => {
  it("names no card without a printing while it reads the printings, then XMage's once the read has failed", async () => {
    const failTheRead = holdTheRead();
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Checking card names…"
    );
    expect(screen.queryByText(XMAGE_PRINTING_MISSING)).not.toBeInTheDocument();

    failTheRead();

    expect(await screen.findByText(XMAGE_PRINTING_MISSING)).toBeInTheDocument();
  });

  it("names no card without a printing once the read knows each printing", async () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Copy for MTG Arena" })
      ).toBeEnabled()
    );
    expect(
      screen.queryByText(/written without a printing/)
    ).not.toBeInTheDocument();
  });
});
