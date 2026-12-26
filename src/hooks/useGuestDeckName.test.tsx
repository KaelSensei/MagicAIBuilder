/**
 * The name of the browser's guest deck on the pages outside the builder: the
 * default one in the player's language, a typed one as it is.
 */
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { createGuestDeck, saveGuestDeck } from "@/lib/deck/guest-deck";
import { aDeckCard } from "@/test/builders/card";
import { renderWithIntl } from "@/test/render-with-intl";
import { useGuestDeckName } from "./useGuestDeckName";

function Name() {
  return <p>{useGuestDeckName() ?? "none"}</p>;
}

const CARDS = [aDeckCard({ name: "Island" })];

beforeEach(() => localStorage.clear());

describe("useGuestDeckName", () => {
  // The first case is also what a browser stored before the name was translated.
  it.each([
    ["Guest Deck", "Deck invité"],
    ["Guest Deck 2", "Guest Deck 2"],
    ["Mon deck", "Mon deck"],
  ])("reads the stored %j as %j in French", (name, shown) => {
    saveGuestDeck({ ...createGuestDeck(), name, cards: CARDS });

    renderWithIntl(<Name />, { locale: "fr" });

    expect(screen.getByText(shown)).toBeVisible();
  });

  it("names no deck without a card", () => {
    saveGuestDeck(createGuestDeck());

    renderWithIntl(<Name />, { locale: "fr" });

    expect(screen.getByText("none")).toBeVisible();
  });
});
