/**
 * Searching the library in the playtest (I-07, US-07-14-01), driven through the real playtest:
 * the player opens the list, picks one card or several, and they enter the battlefield or the
 * hand. Nothing is shuffled unless the player asks, and no playtest key acts behind the open list.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { DeckCard } from "@/lib/deck/types";
import {
  applyMulligan,
  createPlaytestState,
  type PlaytestEngine,
  type RandomSource,
} from "@/lib/playtest/engine";
import { usePlaytestStore } from "@/lib/playtest/store";
import { useShortcutPreferencesStore } from "@/lib/ui/shortcut-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { PlaytestModal } from "./PlaytestModal";

// ─── Fixtures ─────────────────────────────────────────────────────────────
/** Always picks the last index, so the deal keeps the deck's order. */
const inDeckOrder: RandomSource = {
  intBelow: (upperExclusive) => upperExclusive - 1,
};

const aCard = (id: string, name: string, typeLine = "Artifact"): DeckCard =>
  aDeckCard({ id, scryfallId: id, name, typeLine });

const HAND = Array.from({ length: 7 }, (_, index) =>
  aCard(`hand-${index}`, `Hand card ${index}`)
);

const LIBRARY: readonly DeckCard[] = [
  aCard("ring", "Sol Ring"),
  aCard("forest", "Forest", "Basic Land — Forest"),
  aCard("signet", "Arcane Signet"),
  aCard("forest#2", "Forest", "Basic Land — Forest"),
  aCard("pool", "Breeding Pool", "Land — Forest Island"),
  aCard("stone", "Mind Stone"),
  aCard("forest#3", "Forest", "Basic Land — Forest"),
];

function dealtGame(library: readonly DeckCard[] = LIBRARY): PlaytestEngine {
  return createPlaytestState(
    [...HAND, ...library],
    { multiplayer: false, firstMulliganFree: false },
    { random: inDeckOrder }
  );
}

function game(): PlaytestEngine {
  const { engine } = usePlaytestStore.getState();
  if (engine === null) throw new Error("the test expected a game in progress");
  return engine;
}

const ids = (cards: readonly { readonly id: string }[]): string[] =>
  cards.map((card) => card.id);

function renderGame(engine = dealtGame(), locale?: "en" | "fr") {
  usePlaytestStore.setState({ engine, isActive: true, setup: null });
  renderWithProviders(<PlaytestModal deck={aDeck()} onClose={vi.fn()} />, {
    locale,
  });
  return userEvent.setup();
}

const openerButton = (): HTMLElement =>
  screen.getByRole("button", { name: "Search library" });

/** Opens the list and returns the dialog it is in. */
async function openLibrary(user: ReturnType<typeof userEvent.setup>) {
  await user.click(openerButton());
  return screen.getByRole("dialog", { name: "Search your library" });
}

/** The names on the lines of one section, as the player reads them. */
function linesOf(dialog: HTMLElement, section: string): string[] {
  const list = within(dialog).getByRole("list", { name: section });
  return within(list)
    .getAllByRole("checkbox")
    .map((box) => box.closest("label")?.textContent ?? "");
}

const pick = (dialog: HTMLElement, name: RegExp | string): HTMLElement =>
  within(dialog).getByRole("checkbox", { name });

const PUT = "Put onto the battlefield";
const PUT_AND_SHUFFLE = "Put onto the battlefield, then shuffle";

/** The toggle that sends the found cards to this zone. */
const sendTo = (dialog: HTMLElement, destination: string): HTMLElement =>
  within(
    within(dialog).getByRole("group", { name: "Where the chosen cards go" })
  ).getByRole("button", { name: destination });

beforeEach(() => {
  useShortcutPreferencesStore.setState({ singleKeyShortcutsEnabled: true });
});

afterEach(() => {
  usePlaytestStore.setState({ engine: null, isActive: false, setup: null });
});

// ─── Scenarios ────────────────────────────────────────────────────────────
describe("searching the library in the playtest", () => {
  it("lists the library by name, the cards with a basic land type first and apart", async () => {
    const user = renderGame();

    const dialog = await openLibrary(user);

    expect(linesOf(dialog, "Cards with a basic land type")).toEqual([
      "Breeding Pool",
      "Forest 3 copies",
    ]);
    expect(linesOf(dialog, "Other cards")).toEqual([
      "Arcane Signet",
      "Mind Stone",
      "Sol Ring",
    ]);
  });

  it("puts one card onto the battlefield, returns to the table and shuffles nothing", async () => {
    const user = renderGame();
    const dialog = await openLibrary(user);

    await user.click(pick(dialog, "Mind Stone"));
    await user.click(within(dialog).getByRole("button", { name: PUT }));

    expect(
      screen.queryByRole("dialog", { name: "Search your library" })
    ).toBeNull();
    expect(ids(game().battlefield)).toEqual(["stone"]);
    expect(ids(game().library)).toEqual(
      ids(LIBRARY).filter((id) => id !== "stone")
    );
    expect(
      screen.getByText("Put Mind Stone from the library onto the battlefield")
    ).toBeVisible();
    expect(openerButton()).toHaveFocus();
  });

  it("puts several cards and several copies of one card at once", async () => {
    const user = renderGame();
    const dialog = await openLibrary(user);

    await user.click(pick(dialog, /^Forest/));
    await user.selectOptions(
      within(dialog).getByRole("combobox", { name: "Copies of Forest" }),
      "2"
    );
    await user.click(pick(dialog, "Sol Ring"));

    expect(within(dialog).getByRole("status")).toHaveTextContent(
      "3 cards chosen: Forest ×2 and Sol Ring"
    );
    await user.click(within(dialog).getByRole("button", { name: PUT }));

    expect(ids(game().battlefield)).toEqual(["forest", "forest#2", "ring"]);
    expect(game().history).toHaveLength(1);
  });

  it("shuffles after the move when the player asks for it", async () => {
    const user = renderGame();
    const dialog = await openLibrary(user);

    await user.click(pick(dialog, "Sol Ring"));
    await user.click(
      within(dialog).getByRole("button", { name: PUT_AND_SHUFFLE })
    );

    expect(ids(game().battlefield)).toEqual(["ring"]);
    expect(
      screen.getByText(
        "Put Sol Ring from the library onto the battlefield, then shuffled the library"
      )
    ).toBeVisible();
  });

  it("puts the chosen cards into the hand when the player chooses it, once for both buttons", async () => {
    const user = renderGame();
    const dialog = await openLibrary(user);
    expect(sendTo(dialog, "Battlefield")).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await user.click(pick(dialog, "Mind Stone"));
    await user.click(sendTo(dialog, "Hand"));

    expect(within(dialog).queryByRole("button", { name: PUT })).toBeNull();
    expect(
      within(dialog).getByRole("button", {
        name: "Put into your hand, then shuffle",
      })
    ).toBeEnabled();
    await user.click(
      within(dialog).getByRole("button", { name: "Put into your hand" })
    );

    expect(game().battlefield).toEqual([]);
    expect(ids(game().hand)).toEqual([...ids(HAND), "stone"]);
    expect(ids(game().library)).toEqual(
      ids(LIBRARY).filter((id) => id !== "stone")
    );
    expect(
      screen.getByText("Put Mind Stone from the library into your hand")
    ).toBeVisible();
    expect(openerButton()).toHaveFocus();
  });

  it("shuffles after a card goes to the hand when the player asks for it", async () => {
    const user = renderGame();
    const dialog = await openLibrary(user);

    await user.click(sendTo(dialog, "Hand"));
    await user.click(pick(dialog, "Sol Ring"));
    await user.click(
      within(dialog).getByRole("button", {
        name: "Put into your hand, then shuffle",
      })
    );

    expect(ids(game().hand).at(-1)).toBe("ring");
    expect(
      screen.getByText(
        "Put Sol Ring from the library into your hand, then shuffled the library"
      )
    ).toBeVisible();
  });

  it("offers nothing to put until a card is chosen, and takes a choice back", async () => {
    const user = renderGame();
    const dialog = await openLibrary(user);
    const put = within(dialog).getByRole("button", { name: PUT });
    const putAndShuffle = within(dialog).getByRole("button", {
      name: PUT_AND_SHUFFLE,
    });

    expect(put).toBeDisabled();
    expect(putAndShuffle).toBeDisabled();
    expect(within(dialog).getByRole("status")).toHaveTextContent(
      "No card chosen"
    );

    await user.click(pick(dialog, "Sol Ring"));
    expect(put).toBeEnabled();
    expect(putAndShuffle).toBeEnabled();

    await user.click(pick(dialog, "Sol Ring"));
    expect(put).toBeDisabled();
  });

  it("finds a card by name and keeps a choice the search hides", async () => {
    const user = renderGame();
    const dialog = await openLibrary(user);
    await user.click(pick(dialog, "Sol Ring"));

    const search = within(dialog).getByRole("searchbox", {
      name: "Search by name",
    });
    await user.type(search, "sign");

    expect(linesOf(dialog, "Other cards")).toEqual(["Arcane Signet"]);
    expect(
      within(dialog).queryByRole("list", {
        name: "Cards with a basic land type",
      })
    ).toBeNull();
    expect(within(dialog).getByRole("status")).toHaveTextContent(
      "1 card chosen: Sol Ring"
    );

    await user.type(search, "zzz");
    expect(
      within(dialog).getByText("No card in your library matches “signzzz”.")
    ).toBeVisible();
  });

  it("closes on Escape without ending the game or moving a card", async () => {
    const user = renderGame();
    const before = game();
    const dialog = await openLibrary(user);
    await user.click(pick(dialog, "Sol Ring"));

    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("dialog", { name: "Search your library" })
    ).toBeNull();
    expect(game()).toBe(before);
    expect(openerButton()).toHaveFocus();
  });

  it("keeps the playtest's keys from acting behind the open list", async () => {
    const user = renderGame();
    const before = game();
    const dialog = await openLibrary(user);
    pick(dialog, "Sol Ring").focus();

    await user.keyboard("dns");

    expect(game()).toBe(before);

    await user.keyboard("{Escape}");
    await user.keyboard("d");
    expect(game().hand).toHaveLength(before.hand.length + 1);
  });

  it("says so when the library is empty", async () => {
    const user = renderGame(dealtGame([]));

    const dialog = await openLibrary(user);

    expect(within(dialog).getByText("Your library is empty.")).toBeVisible();
    expect(within(dialog).queryByRole("button", { name: PUT })).toBeNull();
  });

  it("is not offered while a mulligan waits for its bottom cards (CR 103.5)", () => {
    renderGame(applyMulligan(dealtGame()));

    expect(screen.queryByRole("button", { name: "Search library" })).toBeNull();
  });

  it("reads in French", async () => {
    const user = renderGame(dealtGame(), "fr");

    await user.click(
      screen.getByRole("button", { name: "Chercher dans la bibliothèque" })
    );

    const dialog = screen.getByRole("dialog", {
      name: "Chercher dans votre bibliothèque",
    });
    expect(
      within(dialog).getByRole("list", {
        name: "Cartes avec un type de terrain de base",
      })
    ).toBeVisible();
    expect(
      within(dialog).getByRole("button", {
        name: "Mettre sur le champ de bataille, puis mélanger",
      })
    ).toBeDisabled();

    await user.click(
      within(
        within(dialog).getByRole("group", {
          name: "Où vont les cartes choisies",
        })
      ).getByRole("button", { name: "Main" })
    );
    expect(
      within(dialog).getByRole("button", {
        name: "Mettre dans votre main, puis mélanger",
      })
    ).toBeDisabled();
  });
});
