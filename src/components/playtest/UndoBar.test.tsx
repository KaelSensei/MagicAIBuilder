/**
 * The undo and the redo that say what they did (I-07, "Undo the last zone change"), driven
 * through the real playtest: the buttons under the board, the same words after the keys, in
 * English and in French.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  createPlaytestState,
  defaultPlaytestCommandDeps,
  reducePlaytest,
  type PlaytestCommand,
  type RandomSource,
} from "@/lib/playtest/engine";
import { usePlaytestStore } from "@/lib/playtest/store";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { PlaytestModal } from "./PlaytestModal";

/** Always picks the last index, so the deal keeps the deck's order. */
const inDeckOrder: RandomSource = {
  intBelow: (upperExclusive) => upperExclusive - 1,
};

const NAMES = [
  "Sol Ring",
  "Forest",
  "Island",
  "Swamp",
  "Plains",
  "Mountain",
  "Wastes",
  "Opt",
  "Shock",
];

const PLAY_SOL_RING: PlaytestCommand = {
  type: "moveToZone",
  cardId: "Sol Ring",
  from: "hand",
  to: "battlefield",
};

/** Opens the playtest on a game where the player has made these moves. */
async function renderAfter(
  moves: readonly PlaytestCommand[],
  locale?: "en" | "fr"
) {
  const dealt = createPlaytestState(
    NAMES.map((name) => aDeckCard({ id: name, scryfallId: name, name })),
    { multiplayer: false, firstMulliganFree: false },
    { random: inDeckOrder }
  );
  // A second between two moves, as a player would leave: their undo entries differ in time.
  const engine = moves.reduce(
    (state, move, index) =>
      reducePlaytest(state, move, {
        ...defaultPlaytestCommandDeps,
        clock: { now: () => index * 1000 },
      }),
    dealt
  );
  usePlaytestStore.setState({ engine, isActive: true, setup: null });
  renderWithProviders(<PlaytestModal deck={aDeck()} onClose={vi.fn()} />, {
    locale,
  });
  await waitFor(() => expect(screen.getByRole("dialog")).toBeVisible());
  return userEvent.setup();
}

/** The bar that holds the undo and what it took back. */
const bar = () => within(screen.getByTestId("playtest-undo-bar"));

function forgetGame(): void {
  usePlaytestStore.getState().stopPlaytest();
}

beforeEach(forgetGame);
afterEach(forgetGame);

describe("undoing the last step of the playtest", () => {
  it("takes the step back and names it, politely", async () => {
    const user = await renderAfter([PLAY_SOL_RING]);
    expect(bar().getByRole("status")).toBeEmptyDOMElement();

    await user.click(bar().getByRole("button", { name: "Undo" }));

    expect(screen.getByText("Battlefield (0)")).toBeInTheDocument();
    expect(bar().getByRole("status")).toHaveTextContent(
      "Undone: Moved Sol Ring from hand to battlefield"
    );
  });

  it("names it in French, in the words of the French log", async () => {
    const user = await renderAfter([PLAY_SOL_RING], "fr");

    await user.click(bar().getByRole("button", { name: "Annuler" }));

    expect(bar().getByRole("status")).toHaveTextContent(
      "Annulé : « Vous avez déplacé Sol Ring de votre main vers le champ de bataille »"
    );
  });

  it("names it after Ctrl+Z too", async () => {
    const user = await renderAfter([{ type: "draw" }]);

    await user.keyboard("{Control>}z{/Control}");

    expect(bar().getByRole("status")).toHaveTextContent("Undone: Drew a card");
  });

  it("takes back the last move of cards, not the life lost since", async () => {
    const user = await renderAfter([
      PLAY_SOL_RING,
      { type: "damage", amount: 3 },
    ]);

    await user.click(bar().getByRole("button", { name: "Undo" }));

    expect(screen.getByText("Battlefield (0)")).toBeInTheDocument();
    expect(screen.getByText("37")).toBeInTheDocument();
    expect(bar().getByRole("button", { name: "Undo" })).toBeDisabled();
  });

  it("says it again when the same move is undone twice in a row", async () => {
    const user = await renderAfter([{ type: "draw" }, { type: "draw" }]);
    const undo = bar().getByRole("button", { name: "Undo" });

    await user.click(undo);
    const first = bar().getByText("Undone: Drew a card");
    await user.click(undo);

    // A live region reads what is added to it: the same words must come in a new element.
    expect(bar().getByText("Undone: Drew a card")).not.toBe(first);
  });

  it("falls silent at the next move", async () => {
    const user = await renderAfter([PLAY_SOL_RING]);
    await user.click(bar().getByRole("button", { name: "Undo" }));

    await user.click(screen.getByRole("button", { name: "Draw card" }));

    expect(bar().getByRole("status")).toBeEmptyDOMElement();
  });

  it("offers no undo before the first move of cards", async () => {
    await renderAfter([{ type: "damage", amount: 3 }]);

    expect(bar().getByRole("button", { name: "Undo" })).toBeDisabled();
    expect(bar().getByRole("button", { name: "Redo" })).toBeDisabled();
  });

  it("is not shown before the hand is dealt", async () => {
    renderWithProviders(<PlaytestModal deck={aDeck()} onClose={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole("dialog")).toBeVisible());

    expect(screen.queryByTestId("playtest-undo-bar")).toBeNull();
  });
});

describe("redoing what was undone", () => {
  it("restores the move and names it, politely", async () => {
    const user = await renderAfter([PLAY_SOL_RING]);
    await user.click(bar().getByRole("button", { name: "Undo" }));

    await user.click(bar().getByRole("button", { name: "Redo" }));

    expect(screen.getByText("Battlefield (1)")).toBeInTheDocument();
    expect(bar().getByRole("status")).toHaveTextContent(
      "Restored: Moved Sol Ring from hand to battlefield"
    );
    expect(bar().getByRole("button", { name: "Redo" })).toBeDisabled();
  });

  it("names it in French", async () => {
    const user = await renderAfter([PLAY_SOL_RING], "fr");
    await user.click(bar().getByRole("button", { name: "Annuler" }));

    await user.click(bar().getByRole("button", { name: "Rétablir" }));

    expect(bar().getByRole("status")).toHaveTextContent(
      "Rétabli : « Vous avez déplacé Sol Ring de votre main vers le champ de bataille »"
    );
  });

  it("is no longer offered after a new move of cards", async () => {
    const user = await renderAfter([PLAY_SOL_RING]);
    await user.click(bar().getByRole("button", { name: "Undo" }));
    expect(bar().getByRole("button", { name: "Redo" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Draw card" }));

    expect(bar().getByRole("button", { name: "Redo" })).toBeDisabled();
  });

  it("takes the focus from an undo with nothing left to undo, and gives it back", async () => {
    const user = await renderAfter([PLAY_SOL_RING]);

    await user.click(bar().getByRole("button", { name: "Undo" }));
    expect(bar().getByRole("button", { name: "Redo" })).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(screen.getByText("Battlefield (1)")).toBeInTheDocument();
    expect(bar().getByRole("button", { name: "Undo" })).toHaveFocus();
  });
});
