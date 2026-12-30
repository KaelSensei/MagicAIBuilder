/**
 * "What the marks and icons mean", under the cards of the deck: the words of
 * its marks and of its icon-only buttons, which their hover titles keep from
 * touch and keyboard (I-64 requirement 4.5).
 *
 * Sociable: the real editor, its views and stores, inside a real `DndContext`.
 */
import { DndContext } from "@dnd-kit/core";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCollectionStore } from "@/lib/collection/store";
import type { DeckFormat } from "@/lib/deck/formats";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckZone } from "@/lib/deck/types";
import {
  useDeckViewPreferencesStore,
  type DeckViewMode,
} from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { DeckEditor } from "./DeckEditor";

const TITLE = "What the marks and icons mean";

interface Opened {
  readonly view?: DeckViewMode;
  readonly format?: DeckFormat;
  /** The zone on screen; the deck's one card is in the main deck. */
  readonly zone?: DeckZone;
  readonly locale?: "en" | "fr";
}

/** Opens the editor of a deck that holds one card, Forest, in its main deck. */
function openEditor({
  view = "list",
  format = "commander",
  zone = "main",
  locale = "en",
}: Opened = {}): void {
  useDeckViewPreferencesStore.setState({ viewMode: view });
  renderWithProviders(
    <DndContext>
      <DeckEditor
        deck={aDeck({
          format,
          cards: [aDeckCard({ id: "forest", name: "Forest" })],
        })}
        onRemoveCard={vi.fn()}
        activeZone={zone}
      />
    </DndContext>,
    { locale }
  );
}

/** Presses the section's title and gives its lines once they are there. */
async function openedLines(title = TITLE): Promise<readonly string[]> {
  const button = screen.getByRole("button", { name: title });
  await userEvent.click(button);
  const list = await screen.findByRole("list", { name: title });
  return [...list.children].map((line) => line.textContent?.trim() ?? "");
}

beforeEach(() => {
  useDeckViewPreferencesStore.setState(
    useDeckViewPreferencesStore.getInitialState(),
    true
  );
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
});

describe("what the marks and icons of the deck mean", () => {
  it("is closed at first, and says each in words once opened", async () => {
    openEditor();
    expect(screen.getByRole("button", { name: TITLE })).toHaveAttribute(
      "aria-expanded",
      "false"
    );

    expect(await openedLines()).toEqual([
      "△▽Double-faced card",
      "△▽ LANDFlexible land (MDFC)",
      "Game Changer",
      "Banned",
      "Outside commander color identity",
      "Set as commander",
      "Change printing",
      "Add note",
      "Move to Considering",
      "Move to Sideboard",
    ]);
  });

  it("leaves out what a deck of a format without commander never shows", async () => {
    openEditor({ format: "modern" });

    expect(await openedLines()).toEqual([
      "△▽Double-faced card",
      "△▽ LANDFlexible land (MDFC)",
      "Banned",
      "Change printing",
      "Add note",
      "Move to Considering",
      "Move to Sideboard",
    ]);
  });

  it("adds Owned and Buy once the player has recorded a card", async () => {
    useCollectionStore.setState({
      collectionCards: {
        ring: {
          id: "ring",
          scryfallId: "ring",
          name: "Sol Ring",
          quantity: 1,
          foil: false,
          condition: null,
          acquiredAt: null,
          price: null,
          imageUri: "",
          createdAt: new Date("2026-11-01T00:00:00Z"),
        },
      },
    });
    openEditor();

    expect((await openedLines()).slice(-3)).toEqual([
      "Owned: your collection holds the copies the deck needs, in this printing.",
      "Buy: your collection lacks copies of this printing. The number says how many when it is more than one.",
      "The Collection button hides these two marks, or shows them again.",
    ]);
  });

  it("reads in French", async () => {
    openEditor({ locale: "fr" });

    expect(
      await openedLines("Que veulent dire les marques et les icônes")
    ).toContain("Déplacer vers la réserve");
  });

  it.each<DeckViewMode>(["grid", "list", "stacks", "table"])(
    "is there in the %s",
    (view) => {
      openEditor({ view });

      expect(screen.getByRole("button", { name: TITLE })).toBeVisible();
    }
  );

  it("is not there in the text, which shows no mark", () => {
    openEditor({ view: "text" });
    expect(screen.queryByRole("button", { name: TITLE })).toBeNull();
  });

  it("is not there in an empty zone", () => {
    openEditor({ zone: "sideboard" });

    expect(screen.queryByRole("button", { name: TITLE })).toBeNull();
  });
});
