import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCollectionStore } from "@/lib/collection/store";
import { __resetRateLimiter } from "@/lib/scryfall/client";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { renderWithProviders } from "@/test/render";
import { OwnedCommanderPicker } from "./OwnedCommanderPicker";

// Sociable: the real collection store, search scan and Scryfall client run; only HTTP is replaced,
// by an in-memory copy of the shared search cache the browser reads (`/api/cache/search`).

const DIMIR_QUERY = "is:commander legal:commander id=UB";
const OPEN = { name: "Choose from the commanders you own" };

function commander(name: string): ScryfallCard {
  return {
    id: name,
    name,
    cmc: 4,
    type_line: "Legendary Creature — Human",
    color_identity: ["U", "B"],
  };
}

/** Answers `DIMIR_QUERY` with these cards and records every query read. */
function serveCommanders(
  cards: readonly ScryfallCard[],
  totalCards = cards.length
): string[] {
  const queries: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      const query = url.searchParams.get("query") ?? "";
      const page = Number(url.searchParams.get("page"));
      queries.push(query);
      return query === DIMIR_QUERY && page === 1
        ? Response.json({
            data: {
              object: "list",
              total_cards: totalCards,
              has_more: totalCards > cards.length,
              data: [...cards],
            },
          })
        : new Response(null, { status: 400 });
    })
  );
  return queries;
}

function own(...names: readonly string[]) {
  useCollectionStore.getState().hydrateCollection(
    names.map((name, index) => ({
      id: `row-${index}`,
      scryfallId: `printing-${index}`,
      name,
      quantity: 1,
      foil: false,
      createdAt: "2026-11-01T00:00:00.000Z",
    }))
  );
}

function renderPicker(onSelect = vi.fn(), locale: "en" | "fr" = "en") {
  renderWithProviders(
    <OwnedCommanderPicker
      colors={["U", "B"]}
      selectedName=""
      onSelect={onSelect}
    />,
    { locale }
  );
  return onSelect;
}

beforeEach(() => {
  __resetRateLimiter();
  useCollectionStore.setState({
    collectionCards: {},
    collectionCardsFoil: {},
    isLoading: false,
    loadError: false,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("OwnedCommanderPicker (I-54 slice 17)", () => {
  it("offers nothing to a player with no collection", () => {
    serveCommanders([]);
    renderPicker();

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("reads nothing from Scryfall until the player asks for the list", () => {
    const queries = serveCommanders([]);
    own("Wilhelt, the Rotcleaver");
    renderPicker();

    expect(screen.getByRole("button", OPEN)).toHaveAttribute(
      "aria-expanded",
      "false"
    );
    expect(queries).toEqual([]);
  });

  it("lists only the owned commanders of the chosen colours, by name", async () => {
    serveCommanders([
      commander("Yuriko, the Tiger's Shadow"),
      commander("Wilhelt, the Rotcleaver"),
      commander("Araumi of the Dead Tide"),
    ]);
    own("Wilhelt, the Rotcleaver", "Araumi of the Dead Tide", "Sol Ring");
    renderPicker();
    fireEvent.click(screen.getByRole("button", OPEN));

    const list = await screen.findByRole("list", {
      name: "Commanders you own",
    });
    expect(
      [...list.querySelectorAll("button")].map((b) => b.textContent)
    ).toEqual(["Araumi of the Dead Tide", "Wilhelt, the Rotcleaver"]);
    expect(
      screen.getByText("2 commanders you own in exactly these colors.")
    ).toBeInTheDocument();
  });

  it("hands the chosen commander and its card to the wizard", async () => {
    const wilhelt = commander("Wilhelt, the Rotcleaver");
    serveCommanders([wilhelt]);
    own("Wilhelt, the Rotcleaver");
    const onSelect = renderPicker();
    fireEvent.click(screen.getByRole("button", OPEN));
    fireEvent.click(
      await screen.findByRole("button", { name: "Wilhelt, the Rotcleaver" })
    );

    expect(onSelect).toHaveBeenCalledWith(
      "Wilhelt, the Rotcleaver",
      expect.objectContaining({ id: wilhelt.id })
    );
  });

  it("says so when no owned commander has exactly these colours", async () => {
    serveCommanders([commander("Yuriko, the Tiger's Shadow")]);
    own("Sol Ring");
    renderPicker();
    fireEvent.click(screen.getByRole("button", OPEN));

    expect(
      await screen.findByText("You own no commander in exactly these colors.")
    ).toBeInTheDocument();
  });

  it("says the check is partial instead of claiming a complete list", async () => {
    serveCommanders([commander("Wilhelt, the Rotcleaver")], 300);
    own("Wilhelt, the Rotcleaver");
    renderPicker();
    fireEvent.click(screen.getByRole("button", OPEN));

    expect(
      await screen.findByText(
        "Only 1 of 300 commanders could be checked, so some you own may be missing.",
        {},
        { timeout: 4000 }
      )
    ).toBeInTheDocument();
  });

  it("says the list could not be loaded when Scryfall fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 400 }))
    );
    own("Wilhelt, the Rotcleaver");
    renderPicker();
    fireEvent.click(screen.getByRole("button", OPEN));

    await waitFor(
      () =>
        expect(
          screen.getByText(
            "Your commanders could not be loaded. Search by name above instead."
          )
        ).toBeInTheDocument(),
      { timeout: 4000 }
    );
  });

  it("speaks French to a French player", () => {
    serveCommanders([]);
    own("Wilhelt, the Rotcleaver");
    renderPicker(vi.fn(), "fr");

    expect(
      screen.getByRole("button", {
        name: "Choisir parmi les commandants que vous possédez",
      })
    ).toBeInTheDocument();
  });
});
