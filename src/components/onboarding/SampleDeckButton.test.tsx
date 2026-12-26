/**
 * The button that opens a sample deck, from the press to the outcome said (I-39
 * requirements 1.2, 4.2 and 4.3).
 *
 * Sociable: the hook, the opening and the stores are real, and so is
 * next-intl's router; MSW stands for Scryfall. Where the cards go is tested in
 * `lib/onboarding/open-sample-deck.test.ts`.
 */
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useToastStore } from "@/hooks/useToast";
import {
  createGuestDeck,
  loadGuestDeck,
  saveGuestDeck,
} from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { FIRST_SAMPLE_DECK } from "@/lib/onboarding/sample-decks";
import { CALLING_ALL_ANGELS } from "@/lib/precon/foundations-commander/calling-all-angels";
import { AppRouter } from "@/test/app-router";
import { aDeckCard } from "@/test/builders/card";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { sampleCards } from "@/test/sample-cards";
import { SampleDeckButton } from "./SampleDeckButton";

const COLLECTION = "https://api.scryfall.com/cards/collection";
let lookups = 0;

const server = setupMsw(
  http.post(COLLECTION, () => {
    lookups += 1;
    return HttpResponse.json({
      object: "list",
      not_found: [],
      data: sampleCards(CALLING_ALL_ANGELS),
    });
  })
);

beforeEach(() => {
  lookups = 0;
  localStorage.clear();
  useToastStore.setState({ toasts: [] });
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

function renderButton(locale: TestLocale = "en") {
  const push = vi.fn();
  renderWithProviders(
    <AppRouter push={push}>
      <SampleDeckButton
        sample={FIRST_SAMPLE_DECK}
        label="Open a sample deck"
        describedBy="note"
      />
      <p id="note">What the sample is.</p>
    </AppRouter>,
    { session: null, locale }
  );
  const button = screen.getByRole("button", { name: "Open a sample deck" });
  return { push, button };
}

function toasts() {
  return useToastStore
    .getState()
    .toasts.map(({ type, message }) => [type, message]);
}

describe("SampleDeckButton", () => {
  it("opens the sample in the French builder, labelled with its source and date", async () => {
    const { push, button } = renderButton("fr");
    expect(button).toHaveAccessibleDescription("What the sample is.");

    await userEvent.click(button);

    await waitFor(() => expect(push).toHaveBeenCalledOnce());
    expect(push.mock.calls[0]?.[0]).toBe("/fr/builder/guest");
    expect(toasts()).toEqual([
      [
        "success",
        "L’exemple Calling All Angels est ouvert, avec ses 100 cartes. Cette copie est à vous.",
      ],
    ]);
    expect(loadGuestDeck()).toMatchObject({
      name: "Calling All Angels (exemple)",
      description:
        "Deck d’exemple : une copie de Calling All Angels, un deck officiel Foundations Commander sorti le 2 octobre 2026. Source : https://magic.wizards.com/en/news/announcements/foundations-commander-decklists, lue le 25 décembre 2026.",
      tags: ["exemple"],
    });
  });

  it("says where the deck a guest already had went", async () => {
    saveGuestDeck({
      ...createGuestDeck(),
      name: "My brew",
      cards: [aDeckCard({ name: "Island" })],
    });
    const { button } = renderButton();

    await userEvent.click(button);

    await waitFor(() =>
      expect(toasts()).toEqual([
        [
          "success",
          "The sample Calling All Angels is open, with its 100 cards. Your deck “My brew” is set aside in this browser: open it again from the top of the builder.",
        ],
      ])
    );
  });

  it("names that deck in the player's language when they never named it", async () => {
    saveGuestDeck({
      ...createGuestDeck(),
      cards: [aDeckCard({ name: "Island" })],
    });
    const { button } = renderButton("fr");

    await userEvent.click(button);

    await waitFor(() =>
      expect(toasts()).toEqual([
        ["success", expect.stringContaining("« Deck invité »")],
      ])
    );
  });

  it("mentions no deck set aside when it replaces a sample left as it was", async () => {
    const first = renderButton();
    await userEvent.click(first.button);
    await waitFor(() => expect(first.push).toHaveBeenCalled());
    cleanup();
    useToastStore.setState({ toasts: [] });
    const second = renderButton();

    await userEvent.click(second.button);

    await waitFor(() =>
      expect(toasts()).toEqual([
        [
          "success",
          "The sample Calling All Angels is open, with its 100 cards. This copy is yours to edit.",
        ],
      ])
    );
  });

  it("opens one copy for two presses in a row, and keeps the focus meanwhile", async () => {
    const { push, button } = renderButton();

    await userEvent.dblClick(button);

    expect(button).toHaveFocus();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(lookups).toBe(1);
    expect(push).toHaveBeenCalledOnce();
  });

  it("says that nothing changed when the cards cannot be read, and can be pressed again", async () => {
    server.use(
      http.post(COLLECTION, () => HttpResponse.json({}, { status: 400 }))
    );
    const { push, button } = renderButton();

    await userEvent.click(button);

    await waitFor(() =>
      expect(toasts()).toEqual([
        [
          "error",
          "The sample Calling All Angels could not be opened. Nothing changed. Try again in a moment.",
        ],
      ])
    );
    expect(push).not.toHaveBeenCalled();
    expect(button).toHaveAttribute("aria-disabled", "false");
  });
});
