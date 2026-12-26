/**
 * Characterization of the commands `DeckEditor` sends to the deck store (P1-11). The editor is the
 * builder page's middle panel and had no unit test; these tests pin which store action each of its
 * controls calls, observed through the store's state and the deck API requests the store sends, so
 * the Phase 6 split of the builder cannot rewire a control unnoticed (ADR 0005, rule 6).
 *
 * Sociable: the editor, its zone contents, its rows and the deck store are the real ones. MSW stands
 * in for the deck API and records each request. The editor is mounted as the builder page mounts
 * it: inside a `DndContext`, with the active zone held by its parent, and with `onRemoveCard`
 * passed in rather than read from the store.
 *
 * Tests named "currently … (pinned)" record odd behaviour on purpose. A `fix/` pull request that
 * changes it flips the test with its own Red.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DndContext } from "@dnd-kit/core";
import { http, HttpResponse, type JsonBodyType } from "msw";
import { useState } from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { THRASIOS, TYMNA } from "@/lib/deck/fixtures/partner-cards";
import { createGuestDeck } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import type { Deck, DeckCard, DeckZone } from "@/lib/deck/types";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckEditor } from "./DeckEditor";
import { secondaryZoneCode } from "./SecondaryZoneContentSlot";

const DECK_ID = "deck-1";

/** A deck row as the store holds it; card data follows Scryfall's Oracle text. */
function deckCard(name: string, card: Partial<DeckCard>): DeckCard {
  const slug = name.toLowerCase().replaceAll(/[^a-z]+/g, "-");
  return aDeckCard({
    id: `row-${slug}`,
    scryfallId: `scryfall-${slug}`,
    name,
    colorIdentity: ["U"],
    imageUri: `https://cards.scryfall.io/normal/front/${slug}.jpg`,
    artCropUri: `https://cards.scryfall.io/art_crop/front/${slug}.jpg`,
    notes: null,
    ...card,
  });
}

const TALRAND = deckCard("Talrand, Sky Summoner", {
  manaCost: "{2}{U}{U}",
  cmc: 4,
  typeLine: "Legendary Creature — Merfolk Wizard",
  oracleText:
    "Whenever you cast an instant or sorcery spell, create a 2/2 blue Drake creature token with flying.",
  category: "commander",
});
const COUNTERSPELL = deckCard("Counterspell", {
  manaCost: "{U}{U}",
  cmc: 2,
  typeLine: "Instant",
  oracleText: "Counter target spell.",
  category: "instant",
});
const SOL_RING = deckCard("Sol Ring", {
  manaCost: "{1}",
  cmc: 1,
  typeLine: "Artifact",
  oracleText: "{T}: Add {C}{C}.",
  colorIdentity: [],
  category: "ramp",
});
const ISLANDS = deckCard("Island", {
  typeLine: "Basic Land — Island",
  oracleText: "({T}: Add {U}.)",
  category: "land",
  quantity: 8,
});
const NEGATE = deckCard("Negate", {
  manaCost: "{1}{U}",
  cmc: 2,
  typeLine: "Instant",
  oracleText: "Counter target noncreature spell.",
  category: "instant",
  zone: "sideboard",
});
const PONDER = deckCard("Ponder", {
  manaCost: "{U}",
  cmc: 1,
  typeLine: "Sorcery",
  oracleText:
    "Look at the top three cards of your library, then put them back in any order. You may shuffle.\nDraw a card.",
  category: "draw",
  quantity: 1,
  zone: "maybeboard",
});

/** Talrand with ten main-deck cards, one sideboard card and one card under consideration. */
function talrandDeck(deck: Partial<Deck> = {}): Deck {
  return {
    ...createGuestDeck(),
    id: DECK_ID,
    name: "Talrand Spells",
    commander: TALRAND,
    cards: [COUNTERSPELL, SOL_RING, ISLANDS, NEGATE, PONDER],
    maybeboard: [PONDER],
    cardRowCount: 6,
    ...deck,
  };
}

/** A request the store sent, as `METHOD path` plus its JSON body when it has one. */
interface SentRequest {
  readonly line: string;
  readonly body?: JsonBodyType;
}

let sent: SentRequest[] = [];

async function record(request: Request): Promise<void> {
  const line = `${request.method} ${new URL(request.url).pathname}`;
  const text = await request.text();
  sent.push(text === "" ? { line } : { line, body: JSON.parse(text) });
}

/** Mounts the editor on the store's copy of the deck, as the builder page does. */
function EditorOnStoreDeck({
  onRemoveCard,
  onActiveZoneChange,
}: {
  readonly onRemoveCard: (id: string) => void;
  readonly onActiveZoneChange: (zone: DeckZone) => void;
}) {
  const deck = useDeckStore((state) => state.decks[DECK_ID]);
  const [activeZone, setActiveZone] = useState<DeckZone>("main");
  if (!deck) return null;
  return (
    <DeckEditor
      deck={deck}
      onRemoveCard={onRemoveCard}
      activeZone={activeZone}
      onActiveZoneChange={(zone) => {
        setActiveZone(zone);
        onActiveZoneChange(zone);
      }}
    />
  );
}

/** Opens `deck` as the store's active deck and renders the editor on it. */
function renderEditor(deck: Deck, locale: TestLocale = "en") {
  useDeckStore.setState({
    decks: { [DECK_ID]: deck },
    activeDeckId: DECK_ID,
    isSyncing: false,
  });
  const onRemoveCard = vi.fn<(id: string) => void>();
  const onActiveZoneChange = vi.fn<(zone: DeckZone) => void>();
  renderWithProviders(
    <DndContext>
      <EditorOnStoreDeck
        onRemoveCard={onRemoveCard}
        onActiveZoneChange={onActiveZoneChange}
      />
    </DndContext>,
    { locale }
  );
  return { onRemoveCard, onActiveZoneChange };
}

/** The store's copy of the deck under test. */
function storedDeck(): Deck | undefined {
  return useDeckStore.getState().decks[DECK_ID];
}

// The side zones' code, which the builder loads while its page is idle.
beforeAll(() => secondaryZoneCode.load());

beforeEach(() => {
  sent = [];
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useDeckViewPreferencesStore.setState(
    useDeckViewPreferencesStore.getInitialState(),
    true
  );
});

// CR 903.3 gives a commander to the Commander variants only. A deck switched to another format keeps
// the one it had until the player removes it.
describe("DeckEditor on a deck with a commander in a format without one", () => {
  const partnerTalrand = { ...TALRAND, oracleText: "Partner" };

  it("keeps the commander's banner and remove button, and asks for no partner", () => {
    renderEditor(
      talrandDeck({
        format: "modern",
        commander: partnerTalrand,
        pairingType: "partner",
      })
    );

    expect(
      screen.getByRole("button", { name: "Remove Talrand, Sky Summoner" })
    ).toBeVisible();
    expect(screen.queryByText(/Search for a/)).not.toBeInTheDocument();
  });

  it("leaves no empty command zone once that commander is removed", () => {
    renderEditor(talrandDeck({ format: "modern", commander: null }));

    expect(screen.queryByText(/commander/i)).not.toBeInTheDocument();
  });

  it("still asks a Brawl deck for the partner it can have", () => {
    renderEditor(
      talrandDeck({
        format: "brawl",
        commander: partnerTalrand,
        pairingType: "partner",
      })
    );

    expect(screen.getByText(/Search for a/)).toBeVisible();
  });

  it("still asks an Oathbreaker deck for a partner", () => {
    renderEditor(
      talrandDeck({
        format: "oathbreaker",
        commander: partnerTalrand,
        pairingType: "partner",
      })
    );

    expect(screen.getByText(/Search for a/)).toBeVisible();
  });
});

describe("characterization: DeckEditor commands", () => {
  setupMsw(
    http.patch("/api/decks/:id/command-zone", async ({ request }) => {
      await record(request);
      return HttpResponse.json({ cards: [], version: 1 });
    }),
    http.patch("/api/decks/:id/cards/:cardId", async ({ request, params }) => {
      await record(request);
      return HttpResponse.json({ id: params.cardId });
    }),
    http.delete("/api/decks/:id/cards/:cardId", async ({ request }) => {
      await record(request);
      return new HttpResponse(null, { status: 204 });
    }),
    http.patch("/api/decks/:id", async ({ request, params }) => {
      await record(request);
      return HttpResponse.json({ id: params.id });
    }),
    // Outside English the rows look up printings in the player's language through the shared
    // Scryfall cache. None is found here, so the rows keep their English names.
    http.get("/api/cache/search", () =>
      HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
    )
  );

  describe("view", () => {
    it("starts in the grid view and switches to the list and back", async () => {
      renderEditor(talrandDeck());
      expect(useDeckViewPreferencesStore.getState().viewMode).toBe("grid");

      await userEvent.click(screen.getByRole("button", { name: "List view" }));
      expect(useDeckViewPreferencesStore.getState().viewMode).toBe("list");
      expect(
        screen.queryByRole("button", { name: "4 cards per row" })
      ).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: "Grid view" }));
      expect(useDeckViewPreferencesStore.getState().viewMode).toBe("grid");
      expect(sent).toEqual([]);
    });

    // Was pinned as "currently each density button is named by its bare
    // number": a screen reader heard "4", and "4 cards per row" was only a
    // tooltip. Design audit S3 names the button by the sentence.
    it("sets the grid density from the button named for it", async () => {
      renderEditor(talrandDeck());
      expect(useDeckViewPreferencesStore.getState().gridCols).toBe(6);

      await userEvent.click(
        screen.getByRole("button", { name: "4 cards per row" })
      );

      expect(useDeckViewPreferencesStore.getState().gridCols).toBe(4);
    });

    it("presses the chosen density, and only that one", async () => {
      renderEditor(talrandDeck());
      const density = screen.getByRole("group", { name: "Cards per row" });
      expect(
        within(density).getByRole("button", { pressed: true })
      ).toHaveAccessibleName("6 cards per row");

      await userEvent.click(
        within(density).getByRole("button", { name: "4 cards per row" })
      );

      expect(within(density).getAllByRole("button", { pressed: true })).toEqual(
        [within(density).getByRole("button", { name: "4 cards per row" })]
      );
    });

    it("names the density buttons in the player's language", () => {
      renderEditor(talrandDeck(), "fr");

      expect(
        screen.getByRole("button", {
          name: "4 cartes par ligne",
          pressed: false,
        })
      ).toBeInTheDocument();
    });

    it("presses the view the player picks and releases the other", async () => {
      renderEditor(talrandDeck());
      const layout = screen.getByRole("group", { name: "Layout" });

      await userEvent.click(
        within(layout).getByRole("button", { name: "List view" })
      );

      expect(
        within(layout).getByRole("button", { name: "List view" })
      ).toHaveAttribute("aria-pressed", "true");
      expect(
        within(layout).getByRole("button", { name: "Grid view" })
      ).toHaveAttribute("aria-pressed", "false");
    });

    // The search panel has a "List view" button too, so without a named toolbar a
    // screen reader hears the same button twice with nothing to tell them apart,
    // and the E2E specs had to pick the editor's by position (audit TT-11).
    it("names the view toolbar, so its buttons can be told from the search panel's", () => {
      renderEditor(talrandDeck());

      const toolbar = screen.getByRole("toolbar", { name: "Deck view" });
      expect(
        within(toolbar).getByRole("button", { name: "List view" })
      ).toHaveAttribute("aria-pressed", "false");
      expect(
        within(toolbar).getByRole("button", { name: "Grid view" })
      ).toHaveAttribute("aria-pressed", "true");
    });
  });

  describe("zones", () => {
    it("counts the main zone with the commander out of 100, and the other zones by quantity", () => {
      renderEditor(talrandDeck());

      expect(screen.getByRole("button", { name: "Main (11)" })).toHaveAttribute(
        "aria-pressed",
        "true"
      );
      expect(
        screen.getByRole("button", { name: "Sideboard (1)" })
      ).toHaveAttribute("aria-pressed", "false");
      expect(
        screen.getByRole("button", { name: "Considering (1)" })
      ).toBeInTheDocument();
      expect(screen.getByText("11/100")).toBeInTheDocument();
    });

    // CR 903.5e: Whtz, the Bibliophile's deck has no maximum size.
    it("counts a Whtz deck of 200 cards without a maximum, as a full deck", () => {
      const whtz = deckCard("Whtz, the Bibliophile", {
        typeLine: "Legendary Creature — Homunculus",
        colorIdentity: ["U", "W"],
        category: "commander",
      });
      renderEditor(
        talrandDeck({
          commander: whtz,
          cards: [{ ...ISLANDS, quantity: 199 }],
          maybeboard: [],
        })
      );

      const toolbar = screen.getByRole("toolbar", { name: "Deck view" });
      // The bare count names no size to compare it with, so an icon says that it is complete.
      expect(
        within(toolbar).getByText("200").querySelector("[data-status='ok']")
      ).toBeInTheDocument();
      expect(screen.queryByText("200/100")).toBeNull();
    });

    // CR 100.2a: a constructed deck holds at least 60 cards, not Commander's 100.
    it("counts a Standard deck of 60 cards out of 60, as a full deck", () => {
      renderEditor(
        talrandDeck({
          format: "standard",
          commander: null,
          cards: [{ ...ISLANDS, quantity: 60 }],
          maybeboard: [],
        })
      );

      const toolbar = screen.getByRole("toolbar", { name: "Deck view" });
      expect(within(toolbar).getByText("60/60+")).toHaveClass("text-[var(--tone-success)]");
    });

    // CR 100.2a: a constructed deck has a minimum size of 60 and no maximum,
    // so three cards past 60 keep a Modern deck complete, not over.
    it("announces a 63-card Modern deck as complete, against its 60-card minimum", () => {
      renderEditor(
        talrandDeck({
          format: "modern",
          commander: null,
          cards: [{ ...ISLANDS, quantity: 63 }],
          maybeboard: [],
        })
      );

      const toolbar = screen.getByRole("toolbar", { name: "Deck view" });
      const counter = within(toolbar).getByText("63/60+");
      expect(counter).toHaveTextContent("63/60+ (complete)");
      expect(counter).toHaveClass("text-[var(--tone-success)]");
    });

    // The deck list and the title bar say the deck's state in words; the
    // editor counter said it in colour alone.
    it("announces a full Standard deck as complete, in words as well as in colour", () => {
      renderEditor(
        talrandDeck({
          format: "standard",
          commander: null,
          cards: [{ ...ISLANDS, quantity: 60 }],
          maybeboard: [],
        })
      );

      const toolbar = screen.getByRole("toolbar", { name: "Deck view" });
      expect(within(toolbar).getByText("60/60+")).toHaveTextContent(
        "60/60+ (complete)"
      );
    });

    it("shows the chosen zone's cards, tells its parent, and keeps the view and sort controls to the main zone", async () => {
      const { onActiveZoneChange } = renderEditor(talrandDeck());

      await userEvent.click(
        screen.getByRole("button", { name: "Sideboard (1)" })
      );

      expect(onActiveZoneChange).toHaveBeenCalledWith("sideboard");
      expect(
        screen.getByRole("button", { name: "Sideboard (1)" })
      ).toHaveAttribute("aria-pressed", "true");
      expect(
        screen.getByRole("button", { name: "Remove Negate" })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Remove Counterspell" })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "List view" })
      ).not.toBeInTheDocument();
      expect(screen.queryByText("11/100")).not.toBeInTheDocument();
    });

    it("moves a main-deck card to the sideboard through the store", async () => {
      renderEditor(talrandDeck());

      await userEvent.click(
        screen.getByRole("button", { name: "Move Counterspell to Sideboard" })
      );

      await waitFor(() =>
        expect(sent).toEqual([
          {
            line: `PATCH /api/decks/${DECK_ID}/cards/${COUNTERSPELL.id}`,
            body: { zone: "sideboard" },
          },
        ])
      );
      expect(
        screen.getByRole("button", { name: "Sideboard (2)" })
      ).toBeInTheDocument();
    });

    it("moves a main-deck card to Considering from the list view through the store", async () => {
      renderEditor(talrandDeck());
      await userEvent.click(screen.getByRole("button", { name: "List view" }));

      await userEvent.click(
        screen.getByRole("button", { name: "Move Counterspell to Considering" })
      );

      await waitFor(() =>
        expect(sent).toEqual([
          {
            line: `PATCH /api/decks/${DECK_ID}/cards/${COUNTERSPELL.id}`,
            body: { zone: "maybeboard" },
          },
        ])
      );
      expect(
        screen.getByRole("button", { name: "Considering (2)" })
      ).toBeInTheDocument();
    });

    // I-04 accessibility (AC-04-08; WCAG 2.2 SC 2.4.6): each grid tile's
    // Considering move was named "Move to Considering", the same on every
    // tile, so a screen reader listing the grid's buttons could not tell which
    // card each one moves. The Sideboard move beside it, and the list row's
    // Considering move, already named their card. This test pinned that gap
    // since #1402.
    it("names the grid view's Considering move after its card, as its Sideboard move", () => {
      renderEditor(talrandDeck());

      expect(
        screen.getByRole("button", { name: "Move Sol Ring to Considering" })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Move Counterspell to Considering" })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Move to Considering" })
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Move Sol Ring to Sideboard" })
      ).toBeInTheDocument();
    });

    it("moves a sideboard card back to the main deck through the store", async () => {
      renderEditor(talrandDeck());
      await userEvent.click(
        screen.getByRole("button", { name: "Sideboard (1)" })
      );

      await userEvent.click(
        screen.getByRole("button", { name: "Move Negate to Main Deck" })
      );

      await waitFor(() =>
        expect(sent).toEqual([
          {
            line: `PATCH /api/decks/${DECK_ID}/cards/${NEGATE.id}`,
            body: { zone: "main" },
          },
        ])
      );
      expect(
        screen.getByRole("button", { name: "Main (12)" })
      ).toBeInTheDocument();
    });

    it("names the sideboard's selection boxes in the player's language", async () => {
      renderEditor(talrandDeck(), "fr");

      await userEvent.click(
        screen.getByRole("button", { name: "Réserve (1)" })
      );

      expect(
        screen.getByRole("button", { name: "Sélectionner Negate" })
      ).toHaveAttribute("aria-pressed", "false");
    });
  });

  describe("rows", () => {
    it("changes a card's category through the store", async () => {
      renderEditor(talrandDeck());

      await userEvent.selectOptions(
        screen.getByRole("combobox", {
          name: "Change category for Counterspell",
        }),
        "Removal"
      );

      await waitFor(() =>
        expect(sent).toEqual([
          {
            line: `PATCH /api/decks/${DECK_ID}/cards/${COUNTERSPELL.id}`,
            body: { category: "removal" },
          },
        ])
      );
      expect(
        storedDeck()?.cards.find((card) => card.id === COUNTERSPELL.id)
          ?.category
      ).toBe("removal");
    });

    it("hands a removed card's row id to onRemoveCard and sends nothing itself", async () => {
      const { onRemoveCard } = renderEditor(talrandDeck());

      await userEvent.click(
        screen.getByRole("button", { name: "Remove Counterspell" })
      );

      expect(onRemoveCard).toHaveBeenCalledWith(COUNTERSPELL.id);
      expect(sent).toEqual([]);
      expect(storedDeck()?.cards).toContainEqual(COUNTERSPELL);
    });
  });

  describe("command zone", () => {
    it("clears the commander through the store in one request: the deck's command zone and the commander's row together", async () => {
      renderEditor(talrandDeck());

      await userEvent.click(
        screen.getByRole("button", { name: "Remove Talrand, Sky Summoner" })
      );

      await waitFor(() =>
        expect(sent).toEqual([
          {
            line: `PATCH /api/decks/${DECK_ID}/command-zone`,
            body: {
              removeCardIds: [],
              clearCommandSlots: ["commander", "partner"],
              addCards: [],
              commandZone: {
                commanderId: null,
                commanderName: null,
                partnerId: null,
                pairingType: "none",
              },
            },
          },
        ])
      );
      expect(storedDeck()?.commander).toBeNull();
      expect(
        screen.getByText("Search for a commander above")
      ).toBeInTheDocument();
    });

    // The banner's button is named after its commander since TT-11; the grid
    // tile's own remove button, in MainZoneContent, by its slot since I-04
    // accessibility bundle 5. Neither reads as its "×" content.
    it("names the banner's remove button after its commander and the grid tile's after its slot", () => {
      renderEditor(talrandDeck());

      expect(
        screen.getByRole("button", { name: "Remove Talrand, Sky Summoner" })
      ).toHaveAttribute("title", "Remove Talrand, Sky Summoner");
      expect(
        screen.getByRole("button", { name: "Remove commander" })
      ).toHaveAttribute("title", "Remove commander");
      expect(screen.queryByRole("button", { name: "×" })).not.toBeInTheDocument();
    });

    it("removes the partner through the store from its banner", async () => {
      const thrasios = deckCard(THRASIOS.name, {
        ...THRASIOS,
        colorIdentity: ["G", "U"],
        category: "commander",
      });
      const tymna = deckCard(TYMNA.name, {
        ...TYMNA,
        colorIdentity: ["W", "B"],
        category: "commander",
      });
      renderEditor(
        talrandDeck({
          commander: thrasios,
          partner: tymna,
          pairingType: "partner",
        })
      );

      await userEvent.click(
        screen.getByRole("button", { name: `Remove ${TYMNA.name}` })
      );

      await waitFor(() =>
        expect(sent).toEqual([
          {
            line: `PATCH /api/decks/${DECK_ID}/command-zone`,
            body: {
              removeCardIds: [],
              clearCommandSlots: ["partner"],
              addCards: [],
              commandZone: { partnerId: null, pairingType: "partner" },
            },
          },
        ])
      );
      expect(storedDeck()?.partner).toBeNull();
      expect(storedDeck()?.commander).toEqual(thrasios);
    });

    // CR 903.5c: a companion must stay in the commander's colour identity too.
    // Its tile said so by a red ring alone (I-49 requirement 2.5).
    it.each([
      ["writes the reason under", "outside", ["B", "R"], 1],
      ["writes nothing under", "within", ["G", "U"], 0],
    ])(
      "%s the tile of a companion %s the commander's colour identity",
      (_says, _where, colorIdentity, labels) => {
        const companion = deckCard("Lurrus, a test companion", {
          typeLine: "Legendary Creature — Cat Nightmare",
          colorIdentity,
          category: "companion",
          zone: "sideboard",
        });
        const thrasios = deckCard(THRASIOS.name, {
          ...THRASIOS,
          colorIdentity: ["G", "U"],
          category: "commander",
        });
        renderEditor(talrandDeck({ commander: thrasios, companion }));

        const tile = document.querySelector<HTMLElement>(
          `[data-deck-card="${companion.id}"]`
        );
        if (tile === null) throw new Error("the companion has no tile");
        expect(
          within(tile).queryAllByText("Outside commander color identity")
        ).toHaveLength(labels);
      }
    );

    it("clears the companion through the store in one request: its row and the deck's companion id together", async () => {
      const keruga = deckCard("Keruga, the Macrosage", {
        manaCost: "{5}{G/U}{G/U}",
        cmc: 7,
        typeLine: "Legendary Creature — Dinosaur Hippo",
        oracleText:
          "Companion — Your starting deck contains only cards with mana value 3 or greater and land cards.",
        colorIdentity: ["G", "U"],
        category: "companion",
        zone: "sideboard",
      });
      const thrasios = deckCard(THRASIOS.name, {
        ...THRASIOS,
        colorIdentity: ["G", "U"],
        category: "commander",
      });
      renderEditor(talrandDeck({ commander: thrasios, companion: keruga }));

      await userEvent.click(screen.getByRole("button", { name: "Clear" }));

      await waitFor(() =>
        expect(sent).toEqual([
          {
            line: `PATCH /api/decks/${DECK_ID}/command-zone`,
            body: {
              removeCardIds: [],
              clearCommandSlots: ["companion"],
              addCards: [],
              commandZone: { companionId: null },
            },
          },
        ])
      );
      expect(storedDeck()?.companion).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Clear" })
      ).not.toBeInTheDocument();
    });
  });
});
