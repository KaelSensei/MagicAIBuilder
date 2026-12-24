/**
 * Saving a playtest and resuming it later (I-07, AC-07-148), driven through the real playtest and
 * this browser's storage: the player saves, closes, opens the playtest again and plays on.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Session } from "next-auth";
import type { Deck } from "@/lib/deck/types";
import { createBrowserSavedGameStore } from "@/lib/playtest/browser-saved-game-store";
import type { PlayedVersion } from "@/lib/playtest/saved-game";
import { usePlaytestStore } from "@/lib/playtest/store";
import {
  aPlayedDeck,
  aSavedGame,
} from "@/lib/playtest/testing/saved-game-samples";
import {
  fillBrowserStorageQuota,
  restoreBrowserStorage,
} from "@/test/browser-storage";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { PlaytestModal } from "./PlaytestModal";

const SLOT = { accountId: "ada", deckId: "deck-1" };
const V1: PlayedVersion = { snapshotId: "snap-1", name: "v1 budget" };

const signedInAs = (id: string): Session => ({
  user: { id, name: id },
  expires: "2027-12-31T00:00:00.000Z",
});

interface Opening {
  readonly deck?: Deck;
  readonly currentDeck?: Deck;
  readonly savedVersion?: PlayedVersion;
  readonly session?: Session | null;
  readonly locale?: TestLocale;
}

/** Opens the playtest, signed in as Ada unless told otherwise. */
async function openPlaytest({
  deck = aPlayedDeck(),
  currentDeck,
  savedVersion,
  session = signedInAs("ada"),
  locale,
}: Opening = {}) {
  const onClose = vi.fn();
  const { unmount } = renderWithProviders(
    <PlaytestModal
      deck={deck}
      currentDeck={currentDeck}
      savedVersion={savedVersion}
      onClose={onClose}
    />,
    { session, locale }
  );
  await waitFor(() => expect(screen.getByRole("dialog")).toBeVisible());
  return { user: userEvent.setup(), onClose, close: unmount };
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const bar = () => within(screen.getByTestId("playtest-undo-bar"));
const storedGame = () => createBrowserSavedGameStore().read(SLOT);
const store = (game = aSavedGame()) =>
  createBrowserSavedGameStore().write(SLOT, game);

/** The bodies of the results sent to the server. */
function recordedRuns(): readonly unknown[] {
  return vi
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method === "POST")
    .map(([, init]) => JSON.parse(String(init?.body)));
}

beforeEach(() => {
  window.localStorage.clear();
  usePlaytestStore.getState().stopPlaytest();
  vi.spyOn(globalThis, "fetch").mockImplementation(
    async () => new Response(JSON.stringify({}), { status: 201 })
  );
});

afterEach(() => {
  restoreBrowserStorage();
  usePlaytestStore.getState().stopPlaytest();
  vi.restoreAllMocks();
});

describe("saving a playtest", () => {
  it("lets the player close the game and resume it where it was", async () => {
    const first = await openPlaytest();
    await first.user.click(button("Draw opening hand"));
    await first.user.click(button("Next turn"));
    await first.user.click(button("-5"));

    await first.user.click(button("Save game"));

    expect(bar().getByRole("status")).toHaveTextContent(
      "Game saved in this browser. Resume it from the playtest of this deck."
    );
    await first.user.click(button("Close playtest"));
    expect(first.onClose).toHaveBeenCalledOnce();
    first.close();

    const second = await openPlaytest();
    expect(screen.getByText(/^Turn 2, 35 life\. Saved on /)).toBeVisible();
    await second.user.click(button("Resume game"));

    expect(screen.getByRole("heading", { name: "Turn 2" })).toBeVisible();
    expect(screen.getByText("35", { exact: true })).toBeVisible();
    expect(bar().getByRole("status")).toHaveTextContent(
      "Game resumed. Undo starts again from here."
    );
    expect(bar().getByRole("button", { name: "Undo" })).toBeDisabled();
  });

  // I-42 requirement 4.3: the count is the game's, not the start screen's.
  it("resumes and restarts a two-player game as a two-player game", async () => {
    const first = await openPlaytest();
    await first.user.click(screen.getByRole("checkbox", { name: /Multi/ }));
    await first.user.click(button("Draw opening hand"));
    await first.user.click(button("Save game"));
    first.close();

    const second = await openPlaytest();
    expect(screen.getByRole("checkbox", { name: /Multi/ })).toBeChecked();
    await second.user.click(button("Resume game"));
    expect(screen.getByText("A game for two players")).toBeVisible();

    await second.user.click(button("Restart"));

    expect(screen.getByText("A game for two players")).toBeVisible();
    expect(button(/^mulligan.*1 to the bottom/i)).toBeEnabled();
  });

  it("offers no saved game after a game was closed without saving", async () => {
    const first = await openPlaytest();
    await first.user.click(button("Draw opening hand"));
    await first.user.click(button("Close playtest"));
    first.close();

    await openPlaytest();

    expect(button("Draw opening hand")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Resume game" })).toBeNull();
  });

  it("says a game could not be saved, and lets the player play on", async () => {
    fillBrowserStorageQuota();
    const { user } = await openPlaytest();
    await user.click(button("Draw opening hand"));

    await user.click(button("Save game"));

    expect(bar().getByRole("alert")).toHaveTextContent(
      /^The game could not be saved: .* closing it will lose it\.$/
    );
    await user.click(button("Draw card"));
    expect(screen.getByText("Hand: 8 cards")).toBeVisible();
    expect(bar().getByRole("alert")).toBeVisible();
  });

  it("is not offered to a visitor, whose games belong to no account", async () => {
    store();
    const { user } = await openPlaytest({ session: null });
    expect(screen.queryByRole("button", { name: "Resume game" })).toBeNull();

    await user.click(button("Draw opening hand"));

    expect(screen.queryByRole("button", { name: "Save game" })).toBeNull();
  });

  it("never shows one account's game to another", async () => {
    store();

    await openPlaytest({ session: signedInAs("grace") });

    expect(button("Draw opening hand")).toBeVisible();
    expect(screen.queryByText("Saved game")).toBeNull();
  });

  it("speaks French to a French player", async () => {
    store();
    const { user } = await openPlaytest({ locale: "fr" });
    expect(
      screen.getByText(/^Tour 2, 37 points de vie\. Sauvegardée le /)
    ).toBeVisible();

    await user.click(button("Reprendre la partie"));

    expect(bar().getByRole("status")).toHaveTextContent(
      "Partie reprise. L’annulation repart d’ici."
    );
    await user.click(button("Sauvegarder la partie"));
    expect(bar().getByRole("status")).toHaveTextContent(
      "Partie sauvegardée dans ce navigateur."
    );
  });
});

describe("resuming a saved playtest", () => {
  it("says a damaged game cannot be opened, and deals a new one", async () => {
    store();
    for (const key of Object.keys(window.localStorage))
      window.localStorage.setItem(key, "{");
    const { user } = await openPlaytest();

    expect(
      screen.getByText(/^The saved game of this deck can no longer be opened/)
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Resume game" })).toBeNull();

    await user.click(button("Draw opening hand"));
    expect(screen.getByText("Hand: 7 cards")).toBeVisible();
  });

  it("leaves no undo button that does nothing when the game waits on a mulligan", async () => {
    const game = aSavedGame();
    store({ ...game, engine: { ...game.engine, cardsToBottom: 1 } });
    const { user } = await openPlaytest();

    await user.click(button("Resume game"));

    const choice = screen.getByRole("group", { name: /^Choose 1 card/ });
    expect(within(choice).queryByRole("button", { name: /undo/i })).toBeNull();
  });

  it("keeps the keep drill beside it", async () => {
    store();
    const { user } = await openPlaytest();

    await user.click(button("Keep or mulligan drill"));
    expect(screen.queryByRole("button", { name: "Resume game" })).toBeNull();
    await user.click(button("Back"));

    expect(button("Resume game")).toBeVisible();
  });
});

describe("the result of a resumed playtest", () => {
  it("is recorded, and the game cannot be resumed to be counted twice", async () => {
    store();
    const { user, onClose } = await openPlaytest();
    await user.click(button("Resume game"));

    await user.click(button("Win"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(recordedRuns()).toEqual([
      expect.objectContaining({ result: "win", turns: 2 }),
    ]);
    expect(storedGame()).toEqual({ kind: "none" });
  });

  it("stays to be resumed when the player skips the record", async () => {
    store();
    const { user, onClose } = await openPlaytest();
    await user.click(button("Resume game"));

    await user.click(button("Skip"));

    expect(onClose).toHaveBeenCalledOnce();
    expect(storedGame().kind).toBe("game");
  });

  it("is filed under the saved version the game was played with", async () => {
    store(aSavedGame({ version: V1 }));
    const { user } = await openPlaytest({
      deck: aPlayedDeck({ cards: [aDeckCard({ name: "Brand new" })] }),
    });
    expect(screen.getByText("Saved version: v1 budget")).toBeVisible();

    await user.click(button("Resume game"));
    expect(screen.getByText("Saved version: v1 budget")).toBeVisible();
    await user.click(button("Loss"));

    await waitFor(() =>
      expect(recordedRuns()).toEqual([
        expect.objectContaining({ snapshotId: "snap-1" }),
      ])
    );
  });

  it("is of the deck itself when the game was, even from a saved version's playtest", async () => {
    store();
    const { user } = await openPlaytest({
      deck: aPlayedDeck({ cards: [aDeckCard({ name: "Old card" })] }),
      currentDeck: aPlayedDeck(),
      savedVersion: V1,
    });
    expect(
      screen.getByText("Played with the deck itself, not with a saved version.")
    ).toBeVisible();

    await user.click(button("Resume game"));
    expect(screen.queryByText("Saved version: v1 budget")).toBeNull();
    await user.click(button("Draw"));

    await waitFor(() => expect(recordedRuns()).toHaveLength(1));
    expect(recordedRuns()[0]).not.toHaveProperty("snapshotId");
  });

  it("is not recorded once the deck has changed, and says why", async () => {
    store();
    const { user } = await openPlaytest({
      deck: aPlayedDeck({ cards: [aDeckCard({ name: "Brand new" })] }),
    });

    await user.click(button("Resume game"));

    expect(button("Win")).toBeDisabled();
    expect(button("Win")).toHaveAccessibleDescription(
      "The deck has changed since this game was dealt, so its result is not recorded."
    );
  });
});
