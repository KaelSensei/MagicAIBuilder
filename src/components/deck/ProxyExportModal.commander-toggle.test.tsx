/**
 * The proxy sheets' "Include commander" choice, by the format of the deck (CR 903.3: only the
 * Commander variants have a commander). The sheets print whatever commander the deck holds, so the
 * choice stays while there is one to leave out.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DeckFormat } from "@/lib/deck/formats";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { ProxyExportModal } from "./ProxyExportModal";

/** The names of the dialog's check boxes for this deck. */
function choicesOf(deck: Partial<Deck>): readonly (string | null)[] {
  renderWithProviders(
    <ProxyExportModal
      deck={aDeck({ cards: [aDeckCard({ name: "Opt" })], ...deck })}
      onClose={vi.fn()}
    />
  );
  return screen
    .getAllByRole("checkbox")
    .map((box) => box.closest("label")?.textContent ?? null);
}

describe("the proxy sheets' choices", () => {
  it.each<DeckFormat>([
    "standard",
    "pioneer",
    "modern",
    "legacy",
    "vintage",
    "pauper",
  ])("leave the commander out of a %s deck's", (format) => {
    expect(choicesOf({ format })).toEqual(["Include basics"]);
  });

  it("keep it for a Modern deck that still holds a commander", () => {
    const commander = aDeckCard({ name: "Talrand, Sky Summoner" });

    expect(choicesOf({ format: "modern", commander })).toEqual([
      "Include basics",
      "Include commander",
    ]);
  });

  it.each<DeckFormat>(["commander", "brawl", "oathbreaker"])(
    "keep it for a %s deck",
    (format) => {
      expect(choicesOf({ format })).toEqual([
        "Include basics",
        "Include commander",
      ]);
    }
  );
});
