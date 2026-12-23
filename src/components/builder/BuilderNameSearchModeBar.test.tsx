/**
 * The Name tab's command-slot toggles, by the format of the deck (CR 903.3: only the Commander
 * variants have a commander). What each toggle searches for is pinned by the builder page's tests.
 */
import { screen } from "@testing-library/react";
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
  return screen.queryAllByRole("button").map((toggle) => toggle.textContent);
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
});
