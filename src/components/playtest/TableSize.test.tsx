/**
 * The table size of a playtest as the player meets it (I-42 requirement 4.3): what the choice
 * changes before the deal, and how many play once the game runs, restarts or is resumed.
 *
 * Sociable: the real modal, store, engine and catalogs. MSW serves the one read the playtest makes.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { DeckFormat } from "@/lib/deck/formats";
import { usePlaytestStore } from "@/lib/playtest/store";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { PlaytestModal } from "./PlaytestModal";

/** A card search that found nothing: in French the playtest asks for the cards' printed names. */
const NO_CARDS = { object: "list", total_cards: 0, has_more: false, data: [] };

setupMsw(
  http.get("/api/decks/deck-1/playtest-sessions", () =>
    HttpResponse.json({ sessions: [], summary: { total: 0 } })
  ),
  http.get("/api/cache/search", () => HttpResponse.json(NO_CARDS)),
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json(NO_CARDS)
  )
);

function openPlaytest(format: DeckFormat, locale: "en" | "fr" = "en") {
  const deck = aDeck({
    id: "deck-1",
    format,
    cards: [aDeckCard({ id: "forest", name: "Forest", quantity: 40 })],
  });
  renderWithProviders(<PlaytestModal deck={deck} onClose={vi.fn()} />, {
    locale,
  });
  return userEvent.setup();
}

const multiplayer = () => screen.getByRole("checkbox", { name: /multi/i });
const header = () => within(screen.getByTestId("playtest-header"));

beforeEach(() => {
  usePlaytestStore.setState({ engine: null, isActive: false, setup: null });
});

describe("choosing the table size", () => {
  // CR 103.5c, 103.8a, 103.8c, 903.12f and 903.12g.
  it.each([
    {
      format: "commander",
      many: "40 life. The first mulligan is free. You draw a card on turn 1.",
      two: "40 life. The first mulligan costs a card. You go first, so you draw no card on turn 1.",
    },
    {
      format: "brawl",
      many: "30 life. The first mulligan is free. You draw a card on turn 1.",
      two: "25 life. The first mulligan is free. You go first, so you draw no card on turn 1.",
    },
    {
      format: "oathbreaker",
      many: "20 life. The first mulligan is free. You draw a card on turn 1.",
      two: "20 life. The first mulligan costs a card. You go first, so you draw no card on turn 1.",
    },
  ] as const)(
    "says what a $format game gives at each size, multiplayer first",
    async ({ format, many, two }) => {
      const user = openPlaytest(format);
      expect(multiplayer()).toBeChecked();
      expect(multiplayer()).toHaveAccessibleDescription(many);

      await user.click(multiplayer());

      expect(multiplayer()).toHaveAccessibleDescription(two);
    }
  );

  it("says it in French", async () => {
    const user = openPlaytest("commander", "fr");

    await user.click(multiplayer());

    expect(multiplayer()).toHaveAccessibleDescription(
      "40 points de vie. Le premier mulligan coûte une carte. Vous commencez : pas de pioche au tour 1."
    );
  });
});

describe("the table size of a running game", () => {
  const draw = () => screen.getByRole("button", { name: "Draw opening hand" });

  it("is multiplayer unless the player says otherwise", async () => {
    const user = openPlaytest("commander");

    await user.click(draw());

    expect(header().getByText(/multiplayer/)).toBeVisible();
  });

  it("stays at two players through a mulligan, an undo and a restart", async () => {
    const user = openPlaytest("commander");
    await user.click(multiplayer());
    await user.click(draw());
    expect(header().getByText(/two players/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: /^mulligan/i }));
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await user.click(screen.getByRole("button", { name: "Restart" }));

    expect(header().getByText(/two players/)).toBeVisible();
    expect(
      screen.getByRole("button", { name: /mulligan.*1 to the bottom/i })
    ).toBeEnabled();
  });

  // Always two players, so there is nothing to choose and nothing to recall.
  it.each(["duel", "modern"] as const)(
    "is neither asked nor shown for %s",
    async (format) => {
      const user = openPlaytest(format);
      expect(screen.queryByRole("checkbox", { name: /multi/i })).toBeNull();

      await user.click(draw());

      expect(header().queryByText(/two players|multiplayer/)).toBeNull();
    }
  );
});
