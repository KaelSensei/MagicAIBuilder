/**
 * The Game Changer mark of the editor's rows, by format: the list belongs to
 * Commander's brackets (https://magic.wizards.com/en/formats/commander, read
 * 2026-12-23), so a deck of another format shows none, in any of its zones.
 *
 * Sociable: the real editor, its lists (the side zones' on-demand chunk
 * included) and stores, inside a real `DndContext`.
 */
import { DndContext } from "@dnd-kit/core";
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ALL_FORMATS, type DeckFormat } from "@/lib/deck/formats";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckZone } from "@/lib/deck/types";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { DeckEditor } from "./DeckEditor";

const ZONES: readonly DeckZone[] = ["main", "sideboard", "maybeboard"];

/** The editor of a deck that holds one Game Changer in `zone`, that zone open. */
function editorOf(format: DeckFormat, zone: DeckZone) {
  const deck = aDeck({
    id: "deck-1",
    format,
    cards: [
      aDeckCard({
        id: "rift",
        name: "Cyclonic Rift",
        isGameChanger: true,
        zone,
      }),
      aDeckCard({ id: "island", name: "Island", category: "land", zone }),
    ],
  });
  return (
    <DndContext>
      <DeckEditor
        deck={deck}
        onRemoveCard={vi.fn()}
        activeZone={zone}
        onActiveZoneChange={vi.fn()}
      />
    </DndContext>
  );
}

beforeEach(() => {
  useDeckViewPreferencesStore.setState(
    { ...useDeckViewPreferencesStore.getInitialState(), viewMode: "list" },
    true
  );
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("the Game Changer mark in the editor", () => {
  it.each(ZONES)(
    "marks the card in the %s of a Commander deck",
    async (zone) => {
      renderWithProviders(editorOf("commander", zone));

      expect(await screen.findByText("Cyclonic Rift")).toBeVisible();
      expect(screen.getAllByTitle("Game Changer")).toHaveLength(1);
    }
  );

  it.each(
    ALL_FORMATS.filter((format) => format !== "commander").flatMap((format) =>
      ZONES.map((zone) => [format, zone] as const)
    )
  )("marks no card of a %s deck in its %s", async (format, zone) => {
    renderWithProviders(editorOf(format, zone));

    expect(await screen.findByText("Cyclonic Rift")).toBeVisible();
    expect(screen.queryByTitle("Game Changer")).toBeNull();
  });

  it("follows a change of format, both ways", () => {
    const { rerender } = renderWithProviders(editorOf("commander", "main"));

    rerender(editorOf("modern", "main"));
    expect(screen.queryByTitle("Game Changer")).toBeNull();

    rerender(editorOf("commander", "main"));
    expect(screen.getByTitle("Game Changer")).toBeVisible();
  });
});
