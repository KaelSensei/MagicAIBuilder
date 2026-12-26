/**
 * One precon's own page (I-17 slice 2): its cards, its facts, the copy a player
 * opens from it and what they changed in it.
 *
 * Sociable: the hooks, the opening, the deck client and the browser storage are
 * real, and so is next-intl's router; MSW stands for Scryfall and the deck API.
 */
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { Session } from "next-auth";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useToastStore } from "@/hooks/useToast";
import { loadGuestDeck, saveGuestDeck } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { FOUNDATIONS_COMMANDER_PRECONS } from "@/lib/precon/foundations-commander/lists";
import { KEEN_ENGINEERING } from "@/lib/precon/foundations-commander/keen-engineering";
import { makeLoadPreconDeck, type PreconDeck } from "@/lib/precon/precon-deck";
import { AppRouter } from "@/test/app-router";
import { aDeckCard } from "@/test/builders/card";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { sampleCards } from "@/test/sample-cards";
import { PreconDeckView } from "./PreconDeckView";

const CARDS = sampleCards(KEEN_ENGINEERING);
const PLAYER: Session = {
  user: { id: "user-1", name: "Ada" },
  expires: "2099-01-01T00:00:00.000Z",
};

const server = setupMsw(
  http.post("https://api.scryfall.com/cards/collection", () =>
    HttpResponse.json({ object: "list", not_found: [], data: CARDS })
  )
);

beforeEach(() => {
  localStorage.clear();
  useToastStore.setState({ toasts: [] });
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

/** Keen Engineering as the server reads it, with the cards it could read. */
async function keenEngineering(cards = CARDS): Promise<PreconDeck> {
  const deck = await makeLoadPreconDeck(FOUNDATIONS_COMMANDER_PRECONS, {
    read: async () => ({ kind: "read", cards }),
  })(KEEN_ENGINEERING.id);
  if (deck === null) throw new Error("fixture");
  return deck;
}

interface PageOptions {
  readonly locale?: TestLocale;
  readonly session?: Session | null;
  readonly deck?: PreconDeck;
}

async function renderPage({
  locale = "en",
  session = null,
  deck,
}: PageOptions = {}) {
  const push = vi.fn();
  renderWithProviders(
    <AppRouter push={push} path={`/${locale}/precons/fdc-keen-engineering`}>
      <PreconDeckView deck={deck ?? (await keenEngineering())} />
    </AppRouter>,
    { session, locale }
  );
  return { push };
}

const changes = () => screen.getByRole("region", { name: "What I changed" });

/** Opens the copy as a guest, which leaves the page for the builder. */
async function openCopy(): Promise<void> {
  const { push } = await renderPage();
  await userEvent.click(
    screen.getByRole("button", { name: "Open as my own deck" })
  );
  await waitFor(() => expect(push).toHaveBeenCalled());
  cleanup();
}

/** Swaps one of the copy's cards for Ponder. */
function swapOneCard(): void {
  const copy = loadGuestDeck();
  if (copy === null) throw new Error("No copy");
  saveGuestDeck({
    ...copy,
    cards: [
      ...copy.cards.filter(({ name }) => name !== "Broodstar"),
      aDeckCard({ name: "Ponder" }),
    ],
  });
}

describe("the page of one precon", () => {
  it("shows its facts, its commander and every card by category", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Keen Engineering" })
    ).toBeVisible();
    expect(screen.getByText("Led by Sai, Master Thopterist")).toBeVisible();
    expect(screen.getByText("Released October 2, 2026")).toBeVisible();
    expect(screen.getByText("100 cards")).toBeVisible();
    expect(screen.getByText("Source read December 25, 2026")).toBeVisible();
    expect(
      screen.getByRole("img", { name: "Sai, Master Thopterist" })
    ).toHaveAttribute("loading", "eager");
    const lands = screen.getByRole("heading", { level: 2, name: /^Lands?/ });
    expect(lands).toHaveTextContent("34");
    expect(screen.getByText("Broodstar")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "See what I changed" })
    ).toHaveAttribute("href", "#changes");
    expect(changes()).toHaveAttribute("id", "changes");
    expect(screen.queryByText(/\$|bracket/i)).not.toBeInTheDocument();
  });

  it("opens a copy named after the deck, dated and sourced, in the French builder", async () => {
    const { push } = await renderPage({ locale: "fr" });

    await userEvent.click(
      screen.getByRole("button", { name: "Ouvrir comme mon deck" })
    );

    await waitFor(() =>
      expect(push.mock.calls[0]?.[0]).toBe("/fr/builder/guest")
    );
    expect(loadGuestDeck()).toMatchObject({
      name: "Keen Engineering",
      tags: [],
      description:
        "Copie de Keen Engineering, un deck officiel sorti le 2 octobre 2026. Source : https://magic.wizards.com/en/news/announcements/foundations-commander-decklists, lue le 25 décembre 2026.",
    });
    expect(useToastStore.getState().toasts.map(({ type }) => type)).toEqual([
      "success",
    ]);
  });

  it("says that nothing changed when the copy cannot be opened", async () => {
    server.use(
      http.post("https://api.scryfall.com/cards/collection", () =>
        HttpResponse.json({}, { status: 400 })
      )
    );
    const { push } = await renderPage();

    await userEvent.click(
      screen.getByRole("button", { name: "Open as my own deck" })
    );

    await waitFor(() =>
      expect(
        useToastStore.getState().toasts.map(({ message }) => message)
      ).toEqual([
        "Keen Engineering could not be opened. Nothing changed. Try again in a moment.",
      ])
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("says how many cards could not be read, and compares nothing with a list that is not whole", async () => {
    await renderPage({ deck: await keenEngineering(CARDS.slice(0, -1)) });

    expect(
      screen.getByText(/could not be read right now\. Reload the page/)
    ).toBeVisible();
    expect(changes()).toHaveTextContent(
      "The sealed list could not be read whole"
    );
    expect(within(changes()).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("what a guest changed in their copy", () => {
  it("asks a guest without a deck to open one", async () => {
    await renderPage();

    expect(
      await within(changes()).findByText(/You have no deck to compare yet/)
    ).toBeVisible();
  });

  it("shows one swap as one card out and one card in", async () => {
    await openCopy();
    swapOneCard();
    await renderPage();

    await userEvent.click(
      await within(changes()).findByRole("button", {
        name: "Compare with the sealed list",
      })
    );

    const result = await within(changes()).findByRole("region", {
      name: "Changes in Keen Engineering",
    });
    expect(
      within(result)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["Broodstar×1", "Ponder×1"]);
    expect(within(result).getByText("Taken out")).toBeVisible();
    expect(within(result).getByText("Added")).toBeVisible();
  });

  it("says so when the copy is still the sealed list", async () => {
    await openCopy();
    await renderPage();

    await userEvent.click(
      await within(changes()).findByRole("button", {
        name: "Compare with the sealed list",
      })
    );

    expect(
      await within(changes()).findByText(
        "No change: Keen Engineering holds the sealed list, card for card."
      )
    ).toBeVisible();
  });
});

describe("what a signed-in player changed", () => {
  const listing = (id: string, name: string) => ({
    id,
    name,
    updatedAt: "2026-12-26T10:00:00.000Z",
    cards: [],
  });

  function serveDecks(answer: () => Response): void {
    server.use(
      http.get("/api/decks", () =>
        HttpResponse.json({
          decks: [
            listing("deck-1", "Keen Engineering"),
            listing("deck-2", "Izzet"),
          ],
          total: 2,
          page: 0,
          limit: 100,
        })
      ),
      http.get("/api/decks/deck-2", answer)
    );
  }

  async function compareSecondDeck(): Promise<void> {
    const choice = await within(changes()).findByRole("combobox", {
      name: "Your deck",
    });
    // No guess from the name: the player chooses.
    expect(choice).toHaveValue("");
    await userEvent.selectOptions(choice, "Izzet");
    await userEvent.click(
      within(changes()).getByRole("button", {
        name: "Compare with the sealed list",
      })
    );
  }

  it("compares the deck they choose", async () => {
    serveDecks(() =>
      HttpResponse.json({
        cards: [
          {
            ...aDeckCard({ name: "Opt" }),
            isCommander: false,
            isPartner: false,
          },
        ],
      })
    );
    await renderPage({ session: PLAYER });

    await compareSecondDeck();

    const result = await within(changes()).findByRole("region", {
      name: "Changes in Izzet",
    });
    expect(within(result).getByText("Opt")).toBeVisible();
    expect(within(result).getByText("Broodstar")).toBeVisible();
  });

  it("says so when the deck cannot be read", async () => {
    serveDecks(() => HttpResponse.json({}, { status: 500 }));
    await renderPage({ session: PLAYER });

    await compareSecondDeck();

    expect(await within(changes()).findByRole("alert")).toHaveTextContent(
      "Your deck could not be compared. Try again in a moment."
    );
  });

  it("offers to read the decks again when the list cannot be read", async () => {
    server.use(
      http.get("/api/decks", () => HttpResponse.json({}, { status: 500 }))
    );
    await renderPage({ session: PLAYER });

    expect(await within(changes()).findByRole("alert")).toHaveTextContent(
      "Your decks could not be read."
    );
    expect(
      within(changes()).getByRole("button", { name: "Try again" })
    ).toBeVisible();
  });
});
