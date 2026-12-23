/**
 * What a screen reader hears while a card is dragged (I-04 AC-04-07, WCAG 2.2
 * SC 4.1.2 and 4.1.3). dnd-kit's own sentences are in English and name the card
 * and its target by their ids: "Picked up draggable item deck-card-42".
 *
 * Sociable: the real editor inside the real drag area, dragged with the
 * keyboard. jsdom lays nothing out, so the test puts the dragged card and one
 * target on the same square.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { DraggableCard } from "@/components/card/DraggableCard";
import { DeckEditor } from "@/components/deck/DeckEditor";
import type { DeckZone } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import {
  useDeckViewPreferencesStore,
  type DeckViewMode,
} from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckDragArea } from "./DeckDragArea";

setupMsw(
  http.get("/api/cache/search", () =>
    HttpResponse.json({
      hit: true,
      data: {
        ...EMPTY_SEARCH_RESPONSE,
        total_cards: 1,
        data: [
          aScryfallCard({
            id: "contresort",
            name: "Counterspell",
            lang: "fr",
            printed_name: "Contresort",
          }),
        ],
      },
    })
  )
);

const DECK = aDeck({
  cards: [
    aDeckCard({ id: "counter", name: "Counterspell", category: "instant" }),
    aDeckCard({ id: "elves", name: "Llanowar Elves", category: "creature" }),
  ],
});

const RECT = { x: 0, y: 0, top: 0, left: 0, toJSON: () => ({}) };
const SQUARE = { ...RECT, right: 100, bottom: 100, width: 100, height: 100 };
const NOTHING = { ...RECT, right: 0, bottom: 0, width: 0, height: 0 };

/** The box dnd-kit moves with the drag, and the label it may hold. */
const DRAGGED_BOX =
  '[style*="position: fixed"], [style*="position: fixed"] > *';

/** Puts the dragged card and `target` on one square, and the rest nowhere. */
function dragOver(target: string): void {
  const measured = vi
    .spyOn(Element.prototype, "getBoundingClientRect")
    .mockImplementation(function measure(this: Element) {
      return this.matches(DRAGGED_BOX) || this.matches(target)
        ? SQUARE
        : NOTHING;
    });
  onTestFinished(() => measured.mockRestore());
}

interface Opened {
  readonly locale?: TestLocale;
  readonly view?: DeckViewMode;
  readonly zone?: DeckZone;
}

function openDragArea({ locale, view = "grid", zone = "main" }: Opened = {}) {
  useDeckViewPreferencesStore.setState({ viewMode: view });
  renderWithProviders(
    <DeckDragArea activeZone={zone} onDragEnd={onDragEnd}>
      <DraggableCard card={aScryfallCard({ name: "Sol Ring" })}>
        a search result
      </DraggableCard>
      <DeckEditor deck={DECK} activeZone={zone} onRemoveCard={() => {}} />
    </DeckDragArea>,
    { locale, session: null }
  );
}

const onDragEnd = vi.fn();

/** Focuses a grip and picks its card up. */
async function pickUp(grip: string): Promise<void> {
  screen.getByRole("button", { name: grip }).focus();
  await userEvent.keyboard("[Space]");
}

const GRIP = "Drag Counterspell to another zone";

beforeEach(() => {
  onDragEnd.mockClear();
  localStorage.clear();
  useDeckViewPreferencesStore.setState(
    useDeckViewPreferencesStore.getInitialState(),
    true
  );
});

describe("dragging a card, read aloud", () => {
  it("names the card, the zone it is over and the zone it is dropped on", async () => {
    dragOver('[aria-label^="Sideboard ("]');
    openDragArea();

    await pickUp(GRIP);
    expect(
      await screen.findByText("Counterspell is over: Sideboard.")
    ).toBeInTheDocument();
    await userEvent.keyboard("[Space]");

    expect(
      await screen.findByText("Counterspell dropped on: Sideboard.")
    ).toBeInTheDocument();
    expect(onDragEnd).toHaveBeenCalledOnce();
  });

  it("speaks French, with the card's French name", async () => {
    dragOver('[aria-label^="Réserve ("]');
    openDragArea({ locale: "fr" });
    await screen.findByRole("button", {
      name: "Changer l'édition de Contresort",
    });

    await pickUp("Glisser Counterspell vers une autre zone");

    expect(
      await screen.findByText("Contresort est au-dessus de : Réserve.")
    ).toBeInTheDocument();
  });

  it("says a card is over no target, and goes back where it was when dropped there", async () => {
    openDragArea();

    await pickUp(GRIP);
    expect(
      await screen.findByText("Counterspell picked up.")
    ).toBeInTheDocument();
    await userEvent.keyboard("[Space]");

    expect(
      await screen.findByText("Counterspell goes back to its place.")
    ).toBeInTheDocument();
  });

  it("says a drag the player gave up left the card in its place", async () => {
    dragOver('[aria-label^="Sideboard ("]');
    openDragArea();
    await pickUp(GRIP);
    await screen.findByText("Counterspell is over: Sideboard.");

    await userEvent.keyboard("[Escape]");

    expect(
      await screen.findByText("Counterspell goes back to its place.")
    ).toBeInTheDocument();
    expect(onDragEnd).not.toHaveBeenCalled();
  });

  it("names the group a card is over by the group of the row under it", async () => {
    dragOver('[data-deck-card="elves"]');
    openDragArea({ view: "list" });

    await pickUp("Drag Counterspell to reorder");

    expect(
      await screen.findByText("Counterspell is over: Creatures.")
    ).toBeInTheDocument();
  });

  it("names the open zone when a search result is over any part of the deck", async () => {
    dragOver('[tabindex="-1"]');
    openDragArea({ zone: "main" });

    await pickUp("Sol Ring");

    expect(
      await screen.findByText("Sol Ring is over: Main.")
    ).toBeInTheDocument();
  });

  it("explains the keys on every grip, in the player's language", () => {
    openDragArea({ locale: "fr" });

    const grip = screen.getByRole("button", {
      name: "Glisser Counterspell vers une autre zone",
    });

    expect(grip).toHaveAccessibleDescription(
      /^Pour saisir la carte, appuyez sur Espace ou Entrée\./
    );
    expect(grip).toHaveAttribute("aria-roledescription", "déplaçable");
    expect(screen.getByRole("button", { name: "Sol Ring" })).toHaveAttribute(
      "aria-roledescription",
      "déplaçable"
    );
  });

  it.each(["list", "stacks"] as const)(
    "describes the grips of the %s in the player's language too",
    async (view) => {
      openDragArea({ locale: "fr", view });

      const grips = await screen.findAllByRole("button", {
        name: /^Glisser Counterspell/,
      });

      for (const grip of grips) {
        expect(grip).toHaveAttribute("aria-roledescription", "déplaçable");
      }
    }
  );
});
