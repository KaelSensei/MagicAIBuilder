/**
 * A token is named in the player's language, on the battlefield and in the log, through the real
 * playtest. The kind of creature stays as the card's rules text prints it, in English: the app
 * holds no French names for creature types.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePlaytestStore } from "@/lib/playtest/store";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { PlaytestModal } from "./PlaytestModal";

/** Opens a running game of a deck whose card says `oracleText`. */
async function renderGame(oracleText: string, locale: TestLocale) {
  const deck = aDeck({ cards: [aDeckCard({ oracleText })] });
  usePlaytestStore.getState().startPlaytest(deck);
  renderWithProviders(<PlaytestModal deck={deck} onClose={vi.fn()} />, {
    locale,
  });
  await waitFor(() => expect(screen.getByRole("dialog")).toBeVisible());
  return userEvent.setup();
}

const permanents = () =>
  usePlaytestStore.getState().engine?.battlefield.map(({ name }) => name);

function forgetGame(): void {
  usePlaytestStore.getState().stopPlaytest();
}

beforeEach(() => {
  forgetGame();
  vi.spyOn(globalThis, "fetch").mockImplementation(
    async () => new Response(JSON.stringify({}), { status: 200 })
  );
});

afterEach(() => {
  forgetGame();
  vi.restoreAllMocks();
});

const SOLDIERS = "Create two 1/1 white Soldier creature tokens.";

describe("creating a token", () => {
  it("names it in French for a French player", async () => {
    const user = await renderGame(SOLDIERS, "fr");

    await user.click(screen.getByRole("button", { name: "Ajouter le jeton" }));

    expect(permanents()).toEqual(["Jeton Soldier 1/1"]);
    expect(
      screen.getByText("Vous avez créé Jeton Soldier 1/1")
    ).toBeInTheDocument();
  });

  it("names it in English for an English player", async () => {
    const user = await renderGame(SOLDIERS, "en");

    await user.click(screen.getByRole("button", { name: "Add token" }));

    expect(permanents()).toEqual(["1/1 Soldier token"]);
  });

  it("leaves an emblem the name of the card that gives it", async () => {
    const user = await renderGame("You get an emblem with “Win.”", "fr");

    await user.click(screen.getByRole("button", { name: "Ajouter le jeton" }));

    expect(permanents()).toEqual(["Card Emblem"]);
  });
});
