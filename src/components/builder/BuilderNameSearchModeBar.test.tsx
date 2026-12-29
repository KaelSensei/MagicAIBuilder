/**
 * The Name tab's command-slot toggles, by the format of the deck (CR 903.3: only the Commander
 * variants have a commander). What each toggle searches for is pinned by the builder page's tests.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { DeckFormat } from "@/lib/deck/formats";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithIntl } from "@/test/render-with-intl";
import { BuilderNameSearchModeBar } from "./BuilderNameSearchModeBar";

/** The toggles of a deck led by a commander with partner, by their words. */
function togglesOf(format: DeckFormat): readonly (string | null)[] {
  renderWithIntl(
    <BuilderNameSearchModeBar
      deck={aDeck({
        format,
        commander: aDeckCard({ name: "Tymna the Weaver" }),
        pairingType: "partner",
      })}
      commanderMode={false}
      partnerMode={false}
      companionMode={false}
      onToggleCommander={vi.fn()}
      onTogglePartner={vi.fn()}
      onToggleCompanion={vi.fn()}
    />
  );
  return screen
    .queryAllByRole("button")
    .filter((button) => button.hasAttribute("aria-pressed"))
    .map((toggle) => toggle.textContent);
}

describe("BuilderNameSearchModeBar", () => {
  it.each<DeckFormat>(["commander", "brawl", "oathbreaker"])(
    "offers a commander, a partner and a companion to a %s deck",
    (format) => {
      expect(togglesOf(format)).toEqual(["Commander", "Partner", "Companion"]);
    }
  );

  it.each<DeckFormat>([
    "standard",
    "pioneer",
    "modern",
    "legacy",
    "vintage",
    "pauper",
  ])(
    "offers none of them to a %s deck, even one that still holds a commander",
    (format) => {
      expect(togglesOf(format)).toEqual([]);
    }
  );

  // I-64 requirement 4.5: hover titles told a mouse alone, and a disabled button takes no focus.
  it.each([
    [
      "a partner beside the commander",
      { commander: aDeckCard({ name: "Tymna" }), pairingType: "partner" },
      "Commander finds the cards that can lead the deck. Partner finds a card for the second place beside it. Companion finds the companion cards: one per deck, outside its main cards.",
    ],
    [
      "no commander yet, which Companion waits for",
      { commander: null, pairingType: "none" },
      "Commander finds the cards that can lead the deck. Companion finds the companion cards: one per deck, outside its main cards. Set a commander first.",
    ],
  ] as const)(
    "says what the buttons find behind an info button: %s",
    async (_case, deck, words) => {
      renderWithIntl(
        <BuilderNameSearchModeBar
          deck={aDeck(deck)}
          commanderMode={false}
          partnerMode={false}
          companionMode={false}
          onToggleCommander={vi.fn()}
          onTogglePartner={vi.fn()}
          onToggleCompanion={vi.fn()}
        />
      );

      await userEvent.click(
        screen.getByRole("button", { name: "About these buttons" })
      );

      expect((await screen.findByRole("note")).textContent).toBe(words);
    }
  );
});
