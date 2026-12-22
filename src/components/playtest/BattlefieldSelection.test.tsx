/**
 * Acting on several permanents at once in the playtest (I-07, US-07-115, AC-07-142), driven
 * through the real playtest: the player selects permanents by checkbox, or with Ctrl or ⌘ and a
 * click, then taps, untaps or sends them away together. The move keys act on the selection too.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  createPlaytestState,
  reducePlaytest,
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

const NAMES = [
  "Llanowar Elves",
  "Sol Ring",
  "Grizzly Bears",
  "Forest",
  "Island",
  "Swamp",
  "Plains",
  "Mountain",
  "Wastes",
];

/** Elves, Ring and Bears on the battlefield, the Ring tapped; four cards in the hand. */
function boardOfThree(): PlaytestEngine {
  const dealt = createPlaytestState(
    NAMES.map((name) => aDeckCard({ id: name, scryfallId: name, name })),
    { multiplayer: false, firstMulliganFree: false },
    { random: inDeckOrder }
  );
  const board = ["Llanowar Elves", "Sol Ring", "Grizzly Bears"].reduce(
    (state, cardId) =>
      reducePlaytest(state, {
        type: "moveToZone",
        cardId,
        from: "hand",
        to: "battlefield",
      }),
    dealt
  );
  return reducePlaytest(board, { type: "tap", cardId: "Sol Ring" });
}

function game(): PlaytestEngine {
  const { engine } = usePlaytestStore.getState();
  if (engine === null) throw new Error("the test expected a game in progress");
  return engine;
}

const names = (cards: readonly { readonly name: string }[]): string[] =>
  cards.map((card) => card.name);

const tappedNames = (): string[] =>
  names(game().battlefield.filter((card) => card.tapped));

function renderGame(engine = boardOfThree(), locale?: "en" | "fr") {
  const onClose = vi.fn();
  usePlaytestStore.setState({ engine, isActive: true, setup: null });
  renderWithProviders(<PlaytestModal deck={aDeck()} onClose={onClose} />, {
    locale,
  });
  return { user: userEvent.setup(), onClose };
}

const selectToggle = (): HTMLElement =>
  screen.getByRole("button", { name: "Select several" });

const box = (name: string | RegExp): HTMLElement =>
  screen.getByRole("checkbox", { name });

const groupActions = () =>
  within(screen.getByRole("group", { name: "Selected permanents" }));

const action = (name: string): HTMLElement =>
  groupActions().getByRole("button", { name });

beforeEach(() => {
  useShortcutPreferencesStore.setState({ singleKeyShortcutsEnabled: true });
});

afterEach(() => {
  usePlaytestStore.setState({ engine: null, isActive: false, setup: null });
});

// ─── Selecting ────────────────────────────────────────────────────────────
describe("selecting several permanents", () => {
  it("offers a checkbox per permanent, which says when the permanent is tapped", async () => {
    const { user } = renderGame();
    expect(
      screen.queryByRole("group", { name: "Selected permanents" })
    ).toBeNull();

    await user.click(selectToggle());

    expect(selectToggle()).toHaveAttribute("aria-pressed", "true");
    expect(box("Select Llanowar Elves")).not.toBeChecked();
    expect(box("Select Sol Ring, tapped")).not.toBeChecked();
    expect(groupActions().getByRole("status")).toHaveTextContent(
      "No permanent selected"
    );
    for (const name of ["Tap", "Untap", "To hand", "To graveyard", "Exile"])
      expect(action(name)).toBeDisabled();
  });

  it("puts one permanent's own buttons away while several are being selected", async () => {
    const { user } = renderGame();
    // The playtest fades in, so its first frame is there but not yet visible.
    expect(
      screen.getByRole("button", { name: "Remove Sol Ring" })
    ).toBeInTheDocument();

    await user.click(selectToggle());
    expect(
      screen.queryByRole("button", { name: "Remove Sol Ring" })
    ).toBeNull();

    await user.click(action("Done"));
    expect(
      screen.getByRole("button", { name: "Remove Sol Ring" })
    ).toBeVisible();
    expect(selectToggle()).toHaveFocus();
  });

  it("selects every permanent at once, and forgets the selection when done", async () => {
    const { user } = renderGame();
    await user.click(selectToggle());

    await user.click(action("Select all"));
    expect(groupActions().getByRole("status")).toHaveTextContent(
      "3 permanents selected"
    );

    await user.click(action("Done"));
    await user.click(selectToggle());
    expect(box("Select Llanowar Elves")).not.toBeChecked();
  });

  it("starts from a Ctrl-click or a ⌘-click on a permanent, and not from a plain click", async () => {
    renderGame();
    const elves = screen.getByRole("img", { name: "Llanowar Elves" });
    const bears = screen.getByRole("img", { name: "Grizzly Bears" });

    fireEvent.click(elves);
    expect(selectToggle()).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(elves, { ctrlKey: true });
    expect(box("Select Llanowar Elves")).toBeChecked();

    fireEvent.click(bears, { metaKey: true });
    expect(box("Select Grizzly Bears")).toBeChecked();
    expect(box("Select Llanowar Elves")).toBeChecked();
  });

  it("offers no selection on an empty battlefield", () => {
    renderGame({ ...boardOfThree(), battlefield: [] });

    expect(screen.queryByRole("button", { name: "Select several" })).toBeNull();
  });

  it("ends when the game is dealt again", async () => {
    const { user } = renderGame();
    await user.click(selectToggle());
    await user.click(box("Select Llanowar Elves"));

    await user.click(screen.getByRole("button", { name: "Restart" }));
    usePlaytestStore.setState({ engine: boardOfThree() });

    expect(
      await screen.findByRole("button", { name: "Remove Sol Ring" })
    ).toBeVisible();
  });

  // Escape closes the playtest and discards the game, so it leaves the selection first.
  it("leaves the selection on Escape, not the game", async () => {
    const { user, onClose } = renderGame();
    await user.click(selectToggle());
    await user.click(box("Select Llanowar Elves"));

    await user.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
    expect(selectToggle()).toHaveAttribute("aria-pressed", "false");
    expect(selectToggle()).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

// ─── Acting on the selection ──────────────────────────────────────────────
describe("acting on the selected permanents together", () => {
  it("taps them in one step and keeps them selected for the next action", async () => {
    const { user } = renderGame();
    const before = game();
    await user.click(selectToggle());
    await user.click(box("Select Llanowar Elves"));
    await user.click(box("Select Grizzly Bears"));

    await user.click(action("Tap"));

    expect(tappedNames()).toEqual([
      "Llanowar Elves",
      "Sol Ring",
      "Grizzly Bears",
    ]);
    expect(
      screen.getByText("Tapped Llanowar Elves and Grizzly Bears")
    ).toBeVisible();
    expect(game().history).toHaveLength(before.history.length + 1);
    expect(action("Tap")).toBeDisabled();

    await user.click(action("Untap"));
    expect(tappedNames()).toEqual(["Sol Ring"]);
  });

  it.each([
    { button: "To graveyard", zone: "graveyard", said: "graveyard" },
    { button: "Exile", zone: "exile", said: "exile" },
    { button: "To hand", zone: "hand", said: "hand" },
  ] as const)(
    "$button sends them away in one step and returns to the table",
    async ({ button, zone, said }) => {
      const { user } = renderGame();
      const before = game();
      await user.click(selectToggle());
      await user.click(box("Select Llanowar Elves"));
      await user.click(box("Select Sol Ring, tapped"));

      await user.click(action(button));

      expect(names(game().battlefield)).toEqual(["Grizzly Bears"]);
      expect(names(game()[zone]).slice(-2)).toEqual([
        "Llanowar Elves",
        "Sol Ring",
      ]);
      expect(
        screen.getByText(
          `Moved Llanowar Elves and Sol Ring from battlefield to ${said}`
        )
      ).toBeVisible();
      expect(selectToggle()).toHaveAttribute("aria-pressed", "false");
      expect(selectToggle()).toHaveFocus();

      await user.click(
        screen.getByRole("button", { name: /undo last action/i })
      );
      expect(game()).toBe(before);
    }
  );

  it("forgets a selected permanent that left the battlefield another way", async () => {
    const { user } = renderGame();
    await user.click(selectToggle());
    await user.click(box("Select Llanowar Elves"));
    await user.click(box("Select Grizzly Bears"));

    // Undo the Ring's tap, then the Bears' arrival.
    const undo = screen.getByRole("button", { name: /undo last action/i });
    await user.click(undo);
    await user.click(undo);

    expect(groupActions().getByRole("status")).toHaveTextContent(
      "1 permanent selected"
    );
  });
});

// ─── Keys ─────────────────────────────────────────────────────────────────
describe("the move keys while permanents are selected", () => {
  it("G sends the whole selection, not only the permanent with the focus", async () => {
    const { user } = renderGame();
    await user.click(selectToggle());
    await user.click(box("Select Llanowar Elves"));
    await user.click(box("Select Sol Ring, tapped"));

    await user.keyboard("g");

    expect(names(game().graveyard)).toEqual(["Llanowar Elves", "Sol Ring"]);
    expect(selectToggle()).toHaveAttribute("aria-pressed", "false");
  });

  it("still moves a hand card that has the focus", async () => {
    const { user } = renderGame();
    await user.click(selectToggle());
    await user.click(box("Select Llanowar Elves"));
    const [handCard] = screen.getAllByRole("button", { name: "Card back" });
    handCard?.focus();

    await user.keyboard("g");

    expect(names(game().graveyard)).toEqual(["Forest"]);
    expect(box("Select Llanowar Elves")).toBeChecked();
  });

  it("is said in the list of keys", async () => {
    const { user } = renderGame();

    await user.click(screen.getByRole("button", { name: "Keys" }));

    // The dialog fades in from transparent, which reads as not visible.
    await waitFor(() =>
      expect(
        screen.getByText(
          "While permanents are selected, G, E and H act on all of them."
        )
      ).toBeVisible()
    );
  });
});

// ─── French ───────────────────────────────────────────────────────────────
it("reads in French", async () => {
  const { user } = renderGame(boardOfThree(), "fr");

  await user.click(
    screen.getByRole("button", { name: "Sélectionner plusieurs" })
  );
  await user.click(
    screen.getByRole("checkbox", { name: "Sélectionner Sol Ring, engagé" })
  );

  const actions = within(
    screen.getByRole("group", { name: "Permanents sélectionnés" })
  );
  expect(actions.getByRole("status")).toHaveTextContent("1 sélectionné");
  for (const name of [
    "Tout sélectionner",
    "Dégager",
    "En main",
    "Au cimetière",
    "Exiler",
    "Terminer",
  ])
    expect(actions.getByRole("button", { name })).toBeEnabled();
});
