/**
 * Saving a deck's theme from the builder's Theme panel (I-102 slice 2), driven
 * as a player would: name a theme, save it, find it again, and what the panel
 * says when it could not be saved or read.
 *
 * Sociable: the deck store, its client and the English and French catalogs
 * run; the fake deck API answers in place of the routes.
 */
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { createGuestDeck, GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import {
  DeckApiRefusal,
  emptyApiDeck,
  installFakeDeckClient,
} from "@/test/fake-deck-client";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { recordToasts } from "@/test/toast-recorder";
import { ThemePanel } from "./ThemePanel";

const deckApi = installFakeDeckClient();
recordToasts();

const DECK_ID = "deck-1";
const DRAGONS = {
  handles: [{ kind: "creatureType", value: "Dragon" }],
  match: "any",
  countBasics: false,
};

/** The panel on the store's deck, as the builder mounts it. */
function BuilderThemePanel({ deckId }: { readonly deckId: string }) {
  const deck = useDeckStore((state) => state.decks[deckId]);
  return deck ? <ThemePanel deck={deck} /> : null;
}

/** Opens a deck the server holds, with this theme stored, then its panel. */
async function openPanel(theme: unknown = null, locale: TestLocale = "en") {
  deckApi.seedDeck({ ...emptyApiDeck(DECK_ID), theme, version: 1 });
  await act(() => useDeckStore.getState().setActiveDeck(DECK_ID));
  return showPanel(DECK_ID, locale);
}

async function showPanel(deckId: string, locale: TestLocale = "en") {
  const user = userEvent.setup();
  const view = renderWithProviders(<BuilderThemePanel deckId={deckId} />, {
    locale,
  });
  await user.click(screen.getByRole("button", { name: /^th[eè]me$/i }));
  const first = locale === "en" ? "Value of handle 1" : "Valeur du critère 1";
  await screen.findByRole("textbox", { name: first });
  return { user, view };
}

const button = (name: string) => screen.getByRole("button", { name });
const valueOf = (number: number) =>
  screen.getByRole("textbox", { name: `Value of handle ${number}` });

beforeEach(() => {
  useDeckStore.setState({ decks: {}, activeDeckId: null, isSyncing: false });
});

describe("ThemePanel, saving", () => {
  it("saves the theme the player named, and shows it when the deck is opened again", async () => {
    const { user, view } = await openPanel();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Kind of handle 1" }),
      "First letter"
    );
    await user.type(valueOf(1), "S");
    await user.click(
      screen.getByRole("checkbox", { name: "Ignore a leading “The”" })
    );
    await user.click(button("Add a handle"));
    await user.type(valueOf(2), " Dragon ");
    await user.click(screen.getByRole("radio", { name: "every handle" }));
    await user.click(
      screen.getByRole("checkbox", { name: "Count basic lands" })
    );
    expect(screen.getByText("Your changes are not saved yet.")).toHaveRole(
      "status"
    );

    await user.click(button("Save theme"));

    await waitFor(() =>
      expect(screen.getByText("This theme is saved with the deck.")).toHaveRole(
        "status"
      )
    );
    expect(deckApi.savedDeck(DECK_ID)?.theme).toEqual({
      handles: [
        { kind: "firstLetter", value: "S", ignoreLeadingThe: true },
        { kind: "creatureType", value: "Dragon" },
      ],
      match: "all",
      countBasics: true,
    });

    view.unmount();
    useDeckStore.setState({ decks: {}, activeDeckId: null });
    await act(() => useDeckStore.getState().setActiveDeck(DECK_ID));
    await showPanel(DECK_ID);

    expect(valueOf(1)).toHaveValue("S");
    expect(valueOf(2)).toHaveValue("Dragon");
    expect(
      screen.getByRole("checkbox", { name: "Ignore a leading “The”" })
    ).toBeChecked();
    expect(screen.getByRole("radio", { name: "every handle" })).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Count basic lands" })
    ).toBeChecked();
  });

  it("writes nothing while nothing changed, and keeps the focus on the button pressed", async () => {
    const { user } = await openPanel(DRAGONS);
    expect(button("Save theme")).toHaveAttribute("aria-disabled", "true");

    await user.click(button("Save theme"));

    expect(button("Save theme")).toHaveFocus();
    expect(deckApi.updateDeckTheme).not.toHaveBeenCalled();
  });

  it("puts the saved theme back when the player discards the changes, and writes nothing", async () => {
    const { user } = await openPanel(DRAGONS);
    await user.type(valueOf(1), "fly");

    await user.click(button("Discard changes"));

    expect(valueOf(1)).toHaveValue("Dragon");
    expect(screen.getByText("This theme is saved with the deck.")).toHaveRole(
      "status"
    );
    expect(deckApi.updateDeckTheme).not.toHaveBeenCalled();
  });

  it("refuses to save an empty handle, names it, and takes the player to it", async () => {
    const { user } = await openPanel(DRAGONS);
    await user.click(button("Add a handle"));

    await user.click(button("Save theme"));

    const message = "Handle 2 has no value. Fill it in or remove it.";
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(valueOf(2)).toHaveFocus();
    expect(valueOf(2)).toBeInvalid();
    expect(valueOf(2)).toHaveAccessibleDescription(message);
    expect(deckApi.updateDeckTheme).not.toHaveBeenCalled();

    await user.type(valueOf(2), "Elf");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("removes the theme once the player removed every handle and saved", async () => {
    const { user } = await openPanel(DRAGONS);
    await user.click(button("Remove handle 1"));
    expect(
      screen.getByText(
        "The theme is still saved with the deck. Save to remove it."
      )
    ).toHaveRole("status");

    await user.click(button("Save theme"));

    await waitFor(() =>
      expect(screen.getByText("No theme is saved with this deck.")).toHaveRole(
        "status"
      )
    );
    expect(deckApi.savedDeck(DECK_ID)?.theme).toBeNull();
  });

  it("keeps what the player typed when the save fails, so that Save tries again", async () => {
    const { user } = await openPanel(DRAGONS);
    deckApi.updateDeckTheme.mockRejectedValueOnce(new DeckApiRefusal(500));
    await user.clear(valueOf(1));
    await user.type(valueOf(1), "Elf");

    await user.click(button("Save theme"));

    await waitFor(() =>
      expect(screen.getByText("Your changes are not saved yet.")).toHaveRole(
        "status"
      )
    );
    expect(valueOf(1)).toHaveValue("Elf");
    expect(deckApi.savedDeck(DECK_ID)?.theme).toEqual(DRAGONS);

    await user.click(button("Save theme"));
    await waitFor(() =>
      expect(screen.getByText("This theme is saved with the deck.")).toHaveRole(
        "status"
      )
    );
    expect(deckApi.savedDeck(DECK_ID)?.theme).toMatchObject({
      handles: [{ value: "Elf" }],
    });
  });

  it("says that it is saving, and sends one save however often the player presses", async () => {
    const { user } = await openPanel();
    const answer = Promise.withResolvers<{ version: number }>();
    deckApi.updateDeckTheme.mockReturnValueOnce(answer.promise);
    await user.type(valueOf(1), "Dragon");

    await user.click(button("Save theme"));
    expect(screen.getByText("Saving…")).toHaveRole("status");
    await user.click(button("Save theme"));
    await act(async () => answer.resolve({ version: 2 }));

    await waitFor(() =>
      expect(screen.getByText("This theme is saved with the deck.")).toHaveRole(
        "status"
      )
    );
    expect(deckApi.updateDeckTheme).toHaveBeenCalledTimes(1);
  });

  it("shows another tab's theme once the deck is read again, when the player changed nothing", async () => {
    await openPanel(DRAGONS);
    const goblins = {
      ...DRAGONS,
      handles: [{ kind: "nameWord", value: "Goblin" }],
    };

    act(() =>
      useDeckStore.setState(({ decks }) => ({
        decks: { ...decks, [DECK_ID]: withTheme(decks[DECK_ID], goblins) },
      }))
    );

    expect(valueOf(1)).toHaveValue("Goblin");
  });

  it("says that a stored theme cannot be read, keeps it, and still opens the panel", async () => {
    const later = { ...DRAGONS, handles: [{ kind: "artist", value: "Guay" }] };
    await openPanel(later);

    expect(
      screen.getByText(
        "This deck has a theme this version cannot read. It stays as it is until you save another."
      )
    ).toBeInTheDocument();
    expect(valueOf(1)).toHaveValue("");
    expect(deckApi.savedDeck(DECK_ID)?.theme).toEqual(later);
  });

  it("keeps the changes while the panel is closed", async () => {
    const { user } = await openPanel(DRAGONS);
    await user.type(valueOf(1), "fly");
    await user.click(button("Theme"));
    expect(
      screen.queryByRole("textbox", { name: "Value of handle 1" })
    ).not.toBeInTheDocument();

    await user.click(button("Theme"));

    expect(valueOf(1)).toHaveValue("Dragonfly");
  });

  it("tells a guest that the browser keeps the theme with the deck", async () => {
    useDeckStore.setState({
      decks: { [GUEST_DECK_ID]: createGuestDeck() },
      activeDeckId: GUEST_DECK_ID,
    });
    const { user } = await showPanel(GUEST_DECK_ID);
    await user.type(valueOf(1), "Dragon");
    await user.click(button("Save theme"));

    await waitFor(() =>
      expect(
        screen.getByText("This theme is kept with your deck in this browser.")
      ).toHaveRole("status")
    );
    expect(deckApi.updateDeckTheme).not.toHaveBeenCalled();
  });

  it("speaks French", async () => {
    const { user } = await openPanel(null, "fr");
    expect(
      screen.getByText("Aucun thème n’est enregistré avec ce deck.")
    ).toHaveRole("status");
    await user.type(
      screen.getByRole("textbox", { name: "Valeur du critère 1" }),
      "Dragon"
    );
    expect(
      screen.getByText("Vos modifications ne sont pas encore enregistrées.")
    ).toHaveRole("status");
    expect(button("Annuler les modifications")).toBeInTheDocument();

    await user.click(button("Enregistrer le thème"));

    await waitFor(() =>
      expect(
        screen.getByText("Ce thème est enregistré avec le deck.")
      ).toHaveRole("status")
    );
  });
});

/** The deck with another stored theme. */
function withTheme(deck: Deck | undefined, theme: unknown): Deck {
  if (!deck) throw new Error("the open deck is gone");
  return { ...deck, theme };
}
