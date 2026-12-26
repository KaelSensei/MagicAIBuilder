/**
 * Quick add finds the player's decks by name and opens one (I-37 slice 23).
 *
 * Sociable: the palette, its deck listing and the real deck client run against
 * the in-memory deck API; the cards are handed in, as the host does. What
 * quick add does with cards alone is pinned in `QuickAddPalette.test.tsx`.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  renderInBuilder,
  SIGNED_IN,
} from "@/components/search/testing/render-in-builder";
import type { ApiDeck } from "@/lib/db/deck-api";
import {
  createGuestDeck,
  GUEST_DECK_ID,
  saveGuestDeck,
} from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { QuickAddReading } from "@/lib/search/quick-add-query";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  DeckApiRefusal,
  emptyApiDeck,
  installFakeDeckClient,
} from "@/test/fake-deck-client";
import { QuickAddPalette, type QuickAddPhase } from "./QuickAddPalette";

const deckApi = installFakeDeckClient();

const KAALIA_CARD = aScryfallCard({ id: "kaalia-card", name: "Kaalia" });
const ANGEL = aScryfallCard({ id: "angel", name: "Angel of Kaalia" });

/** A saved deck of the player, updated on the given day of November 2026. */
function playerDeck(id: string, name: string, day: number): ApiDeck {
  const updatedAt = `2026-11-${String(day).padStart(2, "0")}T00:00:00.000Z`;
  return { ...emptyApiDeck(id, name), version: 1, updatedAt };
}

interface PaletteCase {
  readonly cards?: readonly ScryfallCard[];
  readonly phase?: QuickAddPhase;
  readonly reading?: QuickAddReading;
  readonly startsOpen?: boolean;
}

const onAdd = vi.fn(async () => true);

/** The palette over an empty line, with the search answer the case gives. */
function Palette({
  cards = [],
  phase = cards.length > 0 ? "results" : "empty",
  reading = "name",
  startsOpen = true,
}: PaletteCase) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(startsOpen);
  return (
    <QuickAddPalette
      open={open}
      onOpenChange={setOpen}
      text={text}
      onTextChange={setText}
      reading={reading}
      onReadingChange={vi.fn()}
      scope={{ legality: "commander", identityClause: "" }}
      cards={cards}
      phase={phase}
      onAdd={onAdd}
    />
  );
}

/** Types a line in the palette of a signed-in player with deck A open. */
async function typeLine(line: string, palette: PaletteCase = {}) {
  const user = userEvent.setup();
  const push = renderInBuilder(<Palette {...palette} />, {
    session: SIGNED_IN,
  });
  const box = screen.getByRole("combobox", { name: "Quick add" });
  await user.type(box, line);
  return { user, push, box };
}

/** The names of a group's options, once the group is there. */
async function optionsOf(group: string): Promise<readonly string[]> {
  const options = within(
    await screen.findByRole("group", { name: group })
  ).getAllByRole("option");
  return options.map((option) => option.textContent ?? "");
}

/** The highlighted option's text, or undefined when none is. */
function highlighted(): string | undefined {
  return (
    screen.queryByRole("option", { selected: true })?.textContent ?? undefined
  );
}

beforeEach(() => {
  localStorage.clear();
  onAdd.mockClear();
  // jsdom lays nothing out, so it has no scrollIntoView.
  Element.prototype.scrollIntoView = vi.fn();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useDeckStore.setState({ activeDeckId: "deck-a" });
  deckApi.seedDeck(playerDeck("deck-a", "Kaalia, the open deck", 20));
  deckApi.seedDeck(playerDeck("kaalia", "Kaália Angels", 3));
  deckApi.seedDeck(playerDeck("atraxa", "Atraxa", 18));
});

describe("QuickAddPalette, the player's decks", () => {
  it("lists the matching decks after the cards, in one listbox of two labelled groups, without the open deck", async () => {
    await typeLine("KAALIA", { cards: [KAALIA_CARD, ANGEL] });

    expect(await optionsOf("Your decks")).toEqual(["Kaália AngelsOpen"]);
    expect(await optionsOf("Cards")).toHaveLength(2);
    const groups = within(screen.getByRole("listbox")).getAllByRole("group");
    expect(groups).toEqual([
      screen.getByRole("group", { name: "Cards" }),
      screen.getByRole("group", { name: "Your decks" }),
    ]);
    expect(highlighted()).toContain("Kaalia");
    expect(highlighted()).not.toContain("Open");
  });

  it("adds the first card on Enter although a deck matches", async () => {
    const { user, push } = await typeLine("kaalia", { cards: [KAALIA_CARD] });
    await optionsOf("Your decks");

    await user.keyboard("{Enter}");

    expect(onAdd).toHaveBeenCalledWith(KAALIA_CARD, "main");
    expect(push).not.toHaveBeenCalled();
  });

  it("reaches a deck with the arrows, announces it, opens it on Enter and closes", async () => {
    const { user, push, box } = await typeLine("kaalia", {
      cards: [KAALIA_CARD],
    });
    await optionsOf("Your decks");

    await user.keyboard("{ArrowDown}");
    const deck = screen.getByRole("option", { name: /Kaália Angels/ });
    expect(box).toHaveAttribute("aria-activedescendant", deck.id);
    expect(deck).toHaveAttribute("aria-selected", "true");
    expect(vi.mocked(deck.scrollIntoView).mock.contexts).toEqual([deck]);

    await user.keyboard("{Enter}");
    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0]?.[0]).toMatch(/\/builder\/kaalia$/);
    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("jumps to the decks with Page Down and back to the first card with Page Up", async () => {
    const { user } = await typeLine("kaalia", { cards: [KAALIA_CARD, ANGEL] });
    await optionsOf("Your decks");

    await user.keyboard("{PageDown}");
    expect(highlighted()).toBe("Kaália AngelsOpen");

    await user.keyboard("{PageUp}{Enter}");
    expect(onAdd).toHaveBeenCalledWith(KAALIA_CARD, "main");
  });

  it("opens a pressed deck", async () => {
    const { user, push } = await typeLine("atraxa");

    await user.click(await screen.findByRole("option", { name: /Atraxa/ }));

    expect(push.mock.calls[0]?.[0]).toMatch(/\/builder\/atraxa$/);
  });

  it("opens the only match on Enter once no card answers the line", async () => {
    const { user, push } = await typeLine("atraxa");
    await optionsOf("Your decks");

    await user.keyboard("{Enter}");

    expect(push).toHaveBeenCalledTimes(1);
  });

  it("opens no deck on Enter while the cards are still searched", async () => {
    const { user, push } = await typeLine("atraxa", { phase: "loading" });
    await optionsOf("Your decks");
    expect(highlighted()).toBeUndefined();

    await user.keyboard("{Enter}");

    expect(push).not.toHaveBeenCalled();
  });

  it("keeps Shift+Enter and Alt+Enter for cards", async () => {
    const { user, push } = await typeLine("atraxa");
    await optionsOf("Your decks");

    await user.keyboard("{Shift>}{Enter}{/Shift}{Alt>}{Enter}{/Alt}");

    expect(push).not.toHaveBeenCalled();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("shows three decks at most", async () => {
    for (const day of [1, 2, 4, 5]) {
      deckApi.seedDeck(playerDeck(`elves-${day}`, `Elves ${day}`, day));
    }
    await typeLine("elves");

    expect(await optionsOf("Your decks")).toEqual([
      "Elves 5Open",
      "Elves 4Open",
      "Elves 2Open",
    ]);
  });

  it("finds no deck in the rules text reading, where the line is not a name", async () => {
    await typeLine("atraxa", { reading: "oracle" });
    await waitFor(() => expect(deckApi.fetchDecks).toHaveBeenCalled());

    expect(screen.queryByRole("group", { name: "Your decks" })).toBeNull();
  });

  it("announces how many cards and decks answer the line", async () => {
    await typeLine("kaalia", { cards: [KAALIA_CARD, ANGEL] });

    expect(
      await screen.findByText("2 cards, 1 of your decks.")
    ).toHaveAttribute("aria-live", "polite");
  });

  it("announces nothing before the cards have answered", async () => {
    await typeLine("atraxa", { phase: "loading" });
    await optionsOf("Your decks");

    expect(screen.queryByText(/of your decks\./)).toBeNull();
  });

  it("reads the decks when the palette opens, not before", async () => {
    renderInBuilder(<Palette startsOpen={false} />, { session: SIGNED_IN });

    expect(deckApi.fetchDecks).not.toHaveBeenCalled();
  });

  it("says when the decks could not be read, and still adds cards", async () => {
    deckApi.fetchDecks.mockRejectedValue(new DeckApiRefusal(500));
    const { user } = await typeLine("kaalia", { cards: [KAALIA_CARD] });

    expect(
      await screen.findByText("Some of your decks could not be searched.")
    ).toBeInTheDocument();
    await user.keyboard("{Enter}");
    expect(onAdd).toHaveBeenCalledWith(KAALIA_CARD, "main");
  });

  it("gives every option a 44 px target on touch", async () => {
    await typeLine("kaalia", { cards: [KAALIA_CARD] });
    await optionsOf("Your decks");

    for (const option of screen.getAllByRole("option")) {
      expect(option).toHaveClass("[@media(pointer:coarse)]:min-h-11");
    }
  });

  it("speaks French", async () => {
    const user = userEvent.setup();
    renderInBuilder(<Palette cards={[KAALIA_CARD]} />, {
      session: SIGNED_IN,
      locale: "fr",
    });
    await user.type(screen.getByRole("combobox"), "kaalia");

    expect(await optionsOf("Vos decks")).toEqual(["Kaália AngelsOuvrir"]);
    expect(await optionsOf("Cartes")).toHaveLength(1);
    expect(screen.getByText("1 carte, 1 de vos decks.")).toBeInTheDocument();
  });
});

describe("QuickAddPalette, the deck kept in this browser", () => {
  beforeEach(() => {
    saveGuestDeck({
      ...createGuestDeck(),
      cards: [aDeckCard({ name: "Sol Ring" })],
    });
  });

  it("offers it beside the player's saved decks", async () => {
    const { push, user } = await typeLine("guest");

    expect(await optionsOf("Your decks")).toEqual(["Guest DeckOpen"]);
    await user.keyboard("{Enter}");
    expect(push.mock.calls[0]?.[0]).toMatch(/\/builder\/guest$/);
  });

  it("offers it, and finds it, under its French name", async () => {
    const user = userEvent.setup();
    renderInBuilder(<Palette />, { session: SIGNED_IN, locale: "fr" });
    await user.type(screen.getByRole("combobox"), "invité");

    expect(await optionsOf("Vos decks")).toEqual(["Deck invitéOuvrir"]);
  });

  it("does not offer it to a guest who has it open, and asks the server nothing", async () => {
    useDeckStore.setState({ activeDeckId: GUEST_DECK_ID });
    const user = userEvent.setup();
    renderInBuilder(<Palette />);
    await user.type(screen.getByRole("combobox"), "guest");

    expect(screen.queryByRole("option")).toBeNull();
    expect(deckApi.fetchDecks).not.toHaveBeenCalled();
  });
});
