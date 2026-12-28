import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useState } from "react";
import {
  act,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PlaytestModal } from "./PlaytestModal";
import { usePlaytestStore } from "@/lib/playtest/store";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";

// next/image and framer-motion are noise here; the zones under test are DOM only.
vi.mock("next/image", () => ({
  default: ({ alt }: { readonly alt: string }) => <span>{alt}</span>,
}));

function makeCard(id: string): DeckCard {
  return aDeckCard({
    id,
    scryfallId: id,
    name: `Card ${id}`,
    category: "creature",
    cmc: 1,
    typeLine: "Creature",
  });
}

function makeDeck(format: Deck["format"] = "commander"): Deck {
  return aDeck({
    name: "Kenrith Goodstuff",
    format,
    commander: makeCard("cmd"),
    cards: Array.from({ length: 40 }, (_, i) => makeCard(`c${i}`)),
    cardRowCount: 41,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  });
}

// The header bar and history panel both query, so the modal needs the kit's query client.
function renderModal(deck = makeDeck(), onClose = vi.fn()) {
  return renderWithProviders(<PlaytestModal deck={deck} onClose={onClose} />);
}

/** The builder's side of the playtest: a button that opens it, as the page does. */
function BuilderPlaytest({ onClose }: { readonly onClose: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Playtest this deck
      </button>
      {open && (
        <PlaytestModal
          deck={makeDeck()}
          onClose={() => {
            onClose();
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

/** Opens the playtest from its builder button, with a real keyboard. */
async function openFromBuilder() {
  const user = userEvent.setup();
  const onClose = vi.fn();
  renderWithProviders(<BuilderPlaytest onClose={onClose} />);
  const trigger = screen.getByRole("button", { name: "Playtest this deck" });
  await user.click(trigger);
  return { user, trigger, onClose };
}

/** Deals the opening hand, as the user does before anything else is possible. */
function start() {
  fireEvent.click(screen.getByRole("button", { name: /draw opening hand/i }));
}

/** Settles a pending one-card bottom choice with the first card offered. */
function bottomFirstCard() {
  const choice = screen.getByRole("group", {
    name: /choose 1 card to put on the bottom/i,
  });
  fireEvent.click(within(choice).getAllByRole("button", { pressed: false })[0]);
  fireEvent.click(
    screen.getByRole("button", { name: "Put 1 card on the bottom" })
  );
}

describe("PlaytestModal", () => {
  beforeEach(() => {
    usePlaytestStore.setState({ engine: null, isActive: false, setup: null });
  });

  it("shows the deck name in the header", () => {
    renderModal();
    expect(screen.getByText(/Kenrith Goodstuff/)).toBeDefined();
  });

  it("offers the opening hand before a game exists", () => {
    renderModal();
    expect(
      screen.getByRole("button", { name: /draw opening hand/i })
    ).toBeDefined();
  });

  it.each(["light", "dark"])(
    "uses theme tokens for readable panels in the %s theme",
    (theme) => {
      document.documentElement.dataset.theme = theme;
      renderModal();

      const dialog = screen.getByRole("dialog", { name: /playtest/i });
      const title = screen.getByRole("heading", { name: /kenrith goodstuff/i });

      expect(dialog).toHaveClass("bg-[var(--background)]");
      expect(dialog).toHaveClass("text-[var(--text-primary)]");
      expect(title).toHaveClass("text-[var(--text-primary)]");

      delete document.documentElement.dataset.theme;
    }
  );

  // I-40 requirement 2.1: the playtest covers the whole screen, so in an installed app its frame
  // pads by every inset: the header stays clear of the notch, the hand above the home indicator.
  it("pads its full-screen frame by every safe-area inset", () => {
    renderModal();

    expect(screen.getByRole("dialog", { name: /playtest/i })).toHaveClass(
      "safe-pt-0",
      "safe-pb-0",
      "safe-px-0"
    );
  });

  it("stacks header feedback controls until there is desktop room", () => {
    renderModal();
    start();

    expect(screen.getByTestId("playtest-header")).toHaveClass(
      "flex-col",
      "lg:flex-row"
    );
    expect(screen.getByTestId("playtest-result-bar")).toHaveClass(
      "flex-col",
      "sm:flex-row"
    );
    expect(screen.getByLabelText("Playtest note")).toHaveClass("w-full");
    expect(screen.getByLabelText("Change to try")).toHaveClass("w-full");
  });

  it("deals seven cards and starts on turn 1", () => {
    renderModal();
    start();

    const engine = usePlaytestStore.getState().engine;
    expect(engine?.hand).toHaveLength(7);
    expect(engine?.turn).toBe(1);
    // Shown twice on purpose: the header badge and the phase tracker heading.
    expect(screen.getAllByText("Turn 1")).toHaveLength(2);
  });

  it("renders the phase, life, battlefield and hand zones once started", () => {
    renderModal();
    start();

    expect(screen.getByTestId("phase-Draw")).toBeDefined();
    expect(screen.getByText("40")).toBeDefined(); // life total
    expect(screen.getByText(/No permanents in play/i)).toBeDefined();
    expect(screen.getByText(/Hand: 7 cards/i)).toBeDefined();
  });

  it("uses the format life total rather than Commander's 40", () => {
    renderModal(makeDeck("modern"));
    start();

    expect(usePlaytestStore.getState().engine?.lifeTotal).toBe(20);
  });

  it("advances the phase from the tracker", () => {
    renderModal();
    start();

    fireEvent.click(screen.getByRole("button", { name: /next phase/i }));

    expect(usePlaytestStore.getState().engine?.phase).toBe("Main1");
  });

  it("applies damage from the life tracker", () => {
    renderModal();
    start();

    fireEvent.click(screen.getByRole("button", { name: "-5" }));

    expect(usePlaytestStore.getState().engine?.lifeTotal).toBe(35);
  });

  it("draws a card into hand", () => {
    renderModal();
    start();

    fireEvent.click(screen.getByRole("button", { name: /draw card/i }));

    expect(usePlaytestStore.getState().engine?.hand).toHaveLength(8);
  });

  // The pre-store modal had a mulligan; wiring the engine in must not lose it.
  // It used to go down to six: in Commander the first mulligan is free (CR 103.5c).
  it("takes a free first mulligan in Commander: a new seven, no bottom step", () => {
    renderModal();
    start();

    fireEvent.click(screen.getByRole("button", { name: /mulligan.*free: new seven/i }));

    expect(usePlaytestStore.getState().engine?.hand).toHaveLength(7);
    expect(screen.getByText(/1 mulligan/)).toBeDefined();
    expect(screen.queryByText(/to put on the bottom/)).toBeNull();
    expect(
      screen.getByRole("button", { name: /mulligan.*new seven, 1 to the bottom/i })
    ).toBeEnabled();
  });

  // #1853: the engine logs data, the log speaks the player's language.
  describe("the action log in French", () => {
    function startInFrench() {
      renderWithProviders(
        <PlaytestModal deck={makeDeck()} onClose={vi.fn()} />,
        { locale: "fr" }
      );
      fireEvent.click(
        screen.getByRole("button", { name: /piocher la main de départ/i })
      );
    }

    it("reads a free mulligan in French", () => {
      startInFrench();

      fireEvent.click(
        screen.getByRole("button", { name: /mulligan.*gratuit/i })
      );

      expect(
        screen.getByText("Mulligan gratuit : nouvelle main de sept cartes")
      ).toBeInTheDocument();
    });

    it("reads a move in French, with the zone names and the card name as printed", () => {
      startInFrench();
      const card = usePlaytestStore.getState().engine?.hand[0];
      if (card === undefined) throw new Error("the deal gave no hand");

      act(() => {
        usePlaytestStore.getState().moveToZone(card.id, "hand", "graveyard");
      });

      expect(
        screen.getByText(
          `Vous avez déplacé ${card.name} de votre main vers votre cimetière`
        )
      ).toBeInTheDocument();
    });
  });

  describe("choosing whether the game is multiplayer", () => {
    const multiplayer = () =>
      screen.queryByRole("checkbox", { name: /multiplayer game/i });

    it("lets a one-on-one Commander game bottom a card on the first mulligan", () => {
      renderModal();
      expect(multiplayer()).toBeChecked();

      fireEvent.click(
        screen.getByRole("checkbox", { name: /multiplayer game/i })
      );
      start();
      fireEvent.click(
        screen.getByRole("button", {
          name: /mulligan.*new seven, 1 to the bottom/i,
        })
      );
      bottomFirstCard();

      expect(usePlaytestStore.getState().engine?.hand).toHaveLength(6);
      expect(screen.getByText(/Hand: 6 cards/i)).toBeDefined();
    });

    // The constructed formats are duels.
    it("does not ask for a modern deck", () => {
      renderModal(makeDeck("modern"));

      expect(multiplayer()).toBeNull();
    });

    // CR 903.12f: a two-player Brawl game starts at 25 life, a multiplayer one at 30.
    it("asks a Brawl player and starts a one-on-one game at 25 life", () => {
      renderModal(makeDeck("brawl"));
      expect(multiplayer()).toBeChecked();

      fireEvent.click(
        screen.getByRole("checkbox", { name: /multiplayer game/i })
      );
      start();

      expect(usePlaytestStore.getState().engine?.lifeTotal).toBe(25);
      expect(screen.getByText("25")).toBeDefined();
    });

    // Bracket 1 has a figure for a hand of no lands and no cheap ramp, read
    // against a fresh seven or, without the free mulligan, against a six.
    it.each([
      { table: "multiplayer", isMultiplayer: true, against: /a fresh seven/ },
      { table: "one-on-one", isMultiplayer: false, against: /going to six/ },
    ])(
      "judges the first seven of a $table game against the right next hand",
      ({ isMultiplayer, against }) => {
        renderModal({ ...makeDeck(), targetBracket: 1 });

        if (!isMultiplayer) {
          fireEvent.click(
            screen.getByRole("checkbox", { name: /multiplayer game/i })
          );
        }
        start();

        expect(screen.getByText(/^Bracket 1, first seven:/)).toHaveTextContent(
          against
        );
      }
    );
  });

  it("asks a Modern player which card to bottom, holding the game until then", () => {
    renderModal(makeDeck("modern"));
    start();

    fireEvent.click(screen.getByRole("button", { name: /^mulligan/i }));

    const choice = screen.getByRole("group", { name: /choose 1 card to put on the bottom/i });
    expect(screen.getByRole("button", { name: /next phase/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^mulligan/i })).toBeDisabled();

    fireEvent.click(within(choice).getAllByRole("button", { pressed: false })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Put 1 card on the bottom" }));

    expect(usePlaytestStore.getState().engine?.hand).toHaveLength(6);
    expect(screen.getByText(/Hand: 6 cards/i)).toBeDefined();
    expect(screen.getByRole("button", { name: /next phase/i })).toBeEnabled();
  });

  // The guide's keep rules model Commander decks; other formats keep the land hint.
  it("gives a Commander hand the guide's keep advice instead of the land-only hint", () => {
    renderModal();
    start();

    expect(screen.getByText(/\(mana value 2 or less\)$/)).toBeDefined();
    expect(screen.getByText(/goldfish model/)).toBeDefined();
    expect(screen.queryByText(/^(Balanced start|Land-light|Land-heavy)/)).toBeNull();
  });

  it("keeps the land-balance hint for a Modern hand", () => {
    renderModal(makeDeck("modern"));
    start();

    expect(screen.getByText(/lands? in opening hand/)).toBeDefined();
    expect(screen.queryByText(/goldfish model/)).toBeNull();
  });

  it("shows what to bottom during a Commander bottom choice", () => {
    renderModal();
    start();

    fireEvent.click(screen.getByRole("button", { name: /^mulligan/i }));
    fireEvent.click(screen.getByRole("button", { name: /^mulligan/i }));

    expect(screen.getByText(/^What to bottom:/)).toBeDefined();
  });

  it("stops offering a mulligan once a turn has passed", () => {
    renderModal();
    start();

    fireEvent.click(screen.getByRole("button", { name: /next turn/i }));

    expect(screen.getByRole("button", { name: /^mulligan/i })).toHaveProperty(
      "disabled",
      true
    );
  });

  it("restarts with a fresh seven-card hand", () => {
    renderModal();
    start();
    fireEvent.click(screen.getByRole("button", { name: /^mulligan/i }));

    fireEvent.click(screen.getByRole("button", { name: /restart/i }));

    expect(usePlaytestStore.getState().engine?.hand).toHaveLength(7);
    expect(usePlaytestStore.getState().engine?.mulliganCount).toBe(0);
  });

  it("starts the commander in the command zone and casts it onto the battlefield", () => {
    renderModal();
    start();

    expect(screen.getByRole("heading", { name: /command zone/i })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Cast Card cmd" }));

    const engine = usePlaytestStore.getState().engine;
    expect(engine?.commandZone).toEqual([]);
    expect(engine?.battlefield.map((card) => card.id)).toEqual(["cmd"]);
  });

  describe("recording a game", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    // During the choice the hand still holds seven cards, so a result recorded
    // then would count the cards still to bottom as extra cards seen.
    it("blocks recording a result until the mulligan's bottom choice is made", () => {
      renderModal(makeDeck("modern"));
      start();
      const results = () =>
        ["Win", "Loss", "Draw"].map((name) =>
          screen.getByRole("button", { name })
        );

      fireEvent.click(screen.getByRole("button", { name: /^mulligan/i }));

      for (const button of results()) {
        expect(button).toBeDisabled();
        expect(button).toHaveAccessibleDescription(
          "Finish your mulligan first."
        );
      }
      expect(screen.getByRole("button", { name: "Skip" })).toBeEnabled();

      bottomFirstCard();

      for (const button of results()) expect(button).toBeEnabled();
      expect(screen.queryByText("Finish your mulligan first.")).toBeNull();
    });

    // Casting the commander takes it from the command zone, not from the library.
    // By turn 2 a multiplayer Commander game has seen the seven, the turn-1 draw
    // (CR 103.8c) and the turn-2 draw: nine cards, none extra.
    it("does not record a cast commander as a card seen", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(new Response(JSON.stringify({}), { status: 201 }));
      renderModal();
      start();
      fireEvent.click(screen.getByRole("button", { name: "Cast Card cmd" }));
      fireEvent.click(screen.getByRole("button", { name: /next turn/i }));

      fireEvent.click(screen.getByRole("button", { name: "Win" }));

      const postedSession = () =>
        fetchSpy.mock.calls.find(([, init]) => init?.method === "POST")?.[1]?.body;
      await waitFor(() => expect(postedSession()).toBeDefined());
      expect(JSON.parse(String(postedSession()))).toMatchObject({
        cardsSeen: 9,
        additionalCardsSeen: 0,
      });
    });
  });

  describe("as a modal dialog", () => {
    it("is named after the deck and hides the builder behind it", async () => {
      await openFromBuilder();

      expect(
        screen.getByRole("dialog", { name: "Playtest: Kenrith Goodstuff" })
      ).toBeInTheDocument();
      // The builder leaves the accessibility tree, so Tab and a screen
      // reader no longer reach the page covered by the playtest.
      expect(
        screen.queryByRole("button", { name: "Playtest this deck" })
      ).not.toBeInTheDocument();
    });

    it("moves focus into the playtest when it opens", async () => {
      await openFromBuilder();

      // The first control of the header: the playtest's keys, then Close.
      expect(screen.getByRole("button", { name: "Keys" })).toHaveFocus();
      expect(
        screen.getByRole("button", { name: "Close playtest" })
      ).toBeInTheDocument();
    });

    it("keeps Tab inside the playtest", async () => {
      const { user, trigger } = await openFromBuilder();
      const dialog = screen.getByRole("dialog", { name: /playtest/i });

      // Backwards from the first control wraps to the last one, not the builder.
      await user.tab({ shift: true });

      expect(dialog.contains(document.activeElement)).toBe(true);
      expect(trigger).not.toHaveFocus();
    });

    it("closes on Escape and gives focus back to the builder's button", async () => {
      const { user, trigger, onClose } = await openFromBuilder();

      await user.keyboard("{Escape}");

      expect(onClose).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      await waitFor(() => expect(trigger).toHaveFocus());
    });

    // Closing discards the game, and the action log uses Escape to cancel an edit.
    it("leaves Escape in a text field to the field instead of closing", async () => {
      const { user, onClose } = await openFromBuilder();
      await user.click(
        screen.getByRole("button", { name: /draw opening hand/i })
      );
      await user.type(
        screen.getByRole("textbox", { name: /record a manual action/i }),
        "Tapped two lands{Enter}"
      );
      await user.click(screen.getByRole("button", { name: "Edit" }));
      expect(
        screen.getByRole("textbox", { name: "Edit action" })
      ).toHaveFocus();

      await user.keyboard("{Escape}");

      expect(
        screen.queryByRole("textbox", { name: "Edit action" })
      ).not.toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
      expect(
        screen.getByRole("dialog", { name: /playtest/i })
      ).toBeInTheDocument();
    });
  });

  describe("a new-card trial", () => {
    it("starts with the chosen cards in hand, logs them, and keeps the game out of the recorded sessions", async () => {
      const user = userEvent.setup();
      renderModal();
      const picker = screen.getByRole("group", {
        name: "Start with these cards",
      });

      await user.click(
        within(picker).getByRole("checkbox", { name: "Card c3" })
      );
      await user.click(
        within(picker).getByRole("checkbox", { name: "Card c17" })
      );
      await user.click(
        screen.getByRole("button", { name: /draw opening hand/i })
      );
      await user.click(screen.getByRole("button", { name: "Show cards" }));

      expect(
        screen.getByRole("button", { name: "Card c3" })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Card c17" })
      ).toBeInTheDocument();
      expect(
        screen.getByText("Started with chosen cards: Card c3 and Card c17")
      ).toBeInTheDocument();
      for (const name of ["Win", "Loss", "Draw"]) {
        const button = screen.getByRole("button", { name });
        expect(button).toBeDisabled();
        expect(button).toHaveAccessibleDescription(
          "This game started with chosen cards, so it is not saved as a playtest session."
        );
      }
    });

    it("leaves a game without chosen cards recordable", () => {
      renderModal();
      start();

      expect(screen.getByRole("button", { name: "Win" })).toBeEnabled();
      expect(
        screen.queryByText(/started with chosen cards/i)
      ).not.toBeInTheDocument();
    });
  });

  it("clears the session when closed, so it does not reappear later", () => {
    const onClose = vi.fn();
    renderModal(makeDeck(), onClose);
    start();

    fireEvent.click(screen.getByRole("button", { name: /close playtest/i }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(usePlaytestStore.getState().engine).toBeNull();
  });
});
