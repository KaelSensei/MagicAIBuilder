/**
 * What the controls of a card of the deck are called (I-04 AC-04-08, WCAG 2.2
 * SC 2.4.6): each is named after its card, with the name the row, the tile, the
 * stack or the line shows, in the player's language, in every view.
 *
 * Sociable: the real editor, views, rows and stores inside a real `DndContext`;
 * the card cache answers with one French printing.
 */
import { DndContext } from "@dnd-kit/core";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck, DeckZone } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import {
  useDeckViewPreferencesStore,
  type DeckViewMode,
} from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { DeckEditor } from "./DeckEditor";
import { mainSelectionBarCode } from "./MainSelectionBarSlot";
import { deckTableViewCode } from "./DeckTableViewSlot";
import { secondaryZoneCode } from "./SecondaryZoneContentSlot";
import { stacksViewCode } from "./StacksViewSlot";

setupMsw(
  http.get("/api/cache/search", () =>
    HttpResponse.json({
      hit: true,
      data: {
        ...EMPTY_SEARCH_RESPONSE,
        total_cards: 1,
        data: [
          aScryfallCard({
            id: "fr-rats",
            name: "Relentless Rats",
            lang: "fr",
            printed_name: "Rats implacables",
          }),
        ],
      },
    })
  )
);

/** A legendary card allowed in any number, so that its row has every control. */
const RATS = aDeckCard({
  id: "rats",
  name: "Relentless Rats",
  typeLine: "Legendary Creature — Rat",
  oracleText: "A deck can have any number of cards named Relentless Rats.",
  power: "2",
  toughness: "2",
  colorIdentity: ["B"],
  quantity: 2,
});

/** Opens the deck in French, in one view, on one zone. */
async function openInFrench(
  viewMode: DeckViewMode,
  zone: DeckZone = "main",
  deck: Partial<Deck> = {}
): Promise<void> {
  const opened = aDeck({ cards: [{ ...RATS, zone }], ...deck });
  useDeckViewPreferencesStore.setState({ viewMode });
  useDeckStore.setState({
    decks: { [opened.id]: opened },
    activeDeckId: opened.id,
  });
  renderWithProviders(
    <DndContext>
      <DeckEditor
        deck={opened}
        onRemoveCard={vi.fn()}
        onCardClick={vi.fn()}
        activeZone={zone}
      />
    </DndContext>,
    {
      locale: "fr",
      session: { user: { id: "player" }, expires: "2099-01-01" },
    }
  );
  await screen.findAllByRole("button", { name: /Rats implacables/ });
}

/** The names of the card's controls, the ones a menu hides included. */
function controlNames(): readonly string[] {
  return [
    ...document.querySelectorAll(
      "[data-deck-card] :is(button, select, fieldset, summary)"
    ),
  ].map((control) => control.getAttribute("aria-label") ?? control.textContent);
}

beforeAll(async () => {
  await stacksViewCode.load();
  await mainSelectionBarCode.load();
  await deckTableViewCode.load();
  await secondaryZoneCode.load();
});

beforeEach(() => {
  useDeckViewPreferencesStore.setState(
    useDeckViewPreferencesStore.getInitialState(),
    true
  );
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("the controls of a card, in French", () => {
  it.each<{ view: DeckViewMode; zone: DeckZone; names: readonly string[] }>([
    {
      view: "grid",
      zone: "main",
      names: [
        "Glisser Rats implacables vers une autre zone",
        "Retirer Rats implacables",
      ],
    },
    { view: "list", zone: "main", names: ["Retirer Rats implacables"] },
    { view: "stacks", zone: "main", names: [] },
    { view: "table", zone: "main", names: ["Retirer Rats implacables"] },
    {
      view: "grid",
      zone: "sideboard",
      names: ["Retirer Rats implacables"],
    },
    { view: "list", zone: "sideboard", names: ["Retirer Rats implacables"] },
  ])(
    "carry the French name in the $view of the $zone",
    async ({ view, zone, names }) => {
      await openInFrench(view, zone);

      expect(controlNames()).toEqual(expect.arrayContaining([...names]));
      expect(
        controlNames().filter((name) => name.includes("Relentless Rats"))
      ).toEqual([]);
    }
  );

  it("carry it in the open actions of a stack", async () => {
    await openInFrench("stacks");
    await userEvent.click(
      screen.getByRole("button", { name: "Actions pour Rats implacables" })
    );

    expect(controlNames()).toContain("Retirer Rats implacables");
    expect(controlNames().join()).not.toContain("Relentless Rats");
  });

  it.each<DeckViewMode>(["grid", "list", "stacks", "table"])(
    "carry it on the selection's box in the %s",
    async (view) => {
      await openInFrench(view);
      await userEvent.click(
        screen.getByRole("button", { name: "Sélectionner" })
      );

      expect(controlNames()).toContain("Sélectionner Rats implacables");
      expect(controlNames().join()).not.toContain("Relentless Rats");
    }
  );
});
