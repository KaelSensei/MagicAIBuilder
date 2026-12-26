/**
 * The card panel beside the deck (I-37 requirements 6.1, 6.2 and 6.4): a toggle
 * opens it, and it shows the card the pointer rests on or the focus reached.
 *
 * Sociable: the real editor, its views and stores, inside a real `DndContext`.
 * jsdom lays nothing out: that moving over cards moves none of them, and that
 * the panel is there from 1024 px up, is measured by `e2e/deck-card-panel`.
 */
import { DndContext } from "@dnd-kit/core";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { useCollectionStore } from "@/lib/collection/store";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useBuilderPanelsPreferencesStore } from "@/lib/ui/builder-panels-preferences";
import {
  useDeckViewPreferencesStore,
  type DeckViewMode,
} from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { setScreenWidth } from "@/test/screen-width";
import { useCardInViewStore } from "./card-in-view";
import { cardPanelCode } from "./CardPanelSlot";
import { DeckEditor } from "./DeckEditor";
import { deckTableViewCode } from "./DeckTableViewSlot";
import { secondaryZoneCode } from "./SecondaryZoneContentSlot";
import { stacksViewCode } from "./StacksViewSlot";
import { textViewCode } from "./TextViewSlot";

setupMsw(
  // The rows' names in the player's language, which this file does not need.
  http.get("/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  ),
  // The Owned badge asks once which copies other decks use.
  http.get("/api/collection/commitments", () =>
    HttpResponse.json({ commitments: {} })
  )
);

const SOL_RING = aDeckCard({
  id: "sol-ring",
  scryfallId: "11111111-1111-4111-8111-111111111111",
  name: "Sol Ring",
  manaCost: "{1}",
  typeLine: "Artifact",
  oracleText: "{T}: Add {C}{C}.",
  category: "artifact",
  price: 1.5,
  imageUri: "/images/sol-ring.webp",
});
const NEGATE = aDeckCard({
  id: "negate",
  name: "Negate",
  typeLine: "Instant",
  oracleText: "Counter target noncreature spell.",
  category: "instant",
  price: null,
});
const TALRAND = aDeckCard({
  id: "talrand",
  name: "Talrand, Sky Summoner",
  typeLine: "Legendary Creature — Merfolk Wizard",
  category: "commander",
});
const PONDER = aDeckCard({ id: "ponder", name: "Ponder", zone: "sideboard" });

/** Longer than the pointer must rest on a card. */
const REST_MS = 500;

function openEditor(
  view: DeckViewMode,
  {
    deck = {},
    locale = "en",
  }: { deck?: Partial<Deck>; locale?: TestLocale } = {}
) {
  useDeckViewPreferencesStore.getState().setViewMode(view);
  return renderWithProviders(
    <DndContext>
      <DeckEditor
        deck={aDeck({
          commander: TALRAND,
          cards: [SOL_RING, NEGATE, PONDER],
          ...deck,
        })}
        onRemoveCard={vi.fn()}
      />
    </DndContext>,
    { locale }
  );
}

const toggle = () => screen.getByRole("button", { name: "Card panel" });
const panel = () => screen.queryByRole("region", { name: "Card panel" });
const openPanel = () => act(async () => fireEvent.click(toggle()));

/** The name of the card in the panel, or undefined while it shows none. */
function cardShown(): string | undefined {
  const region = panel();
  const [name] = region ? within(region).queryAllByRole("heading") : [];
  return name?.textContent ?? undefined;
}

/** A part of the card's row, tile, line or banner that holds its name. */
function placeOf(card: DeckCard): HTMLElement {
  const place = document.querySelector<HTMLElement>(
    `[data-deck-card="${card.id}"]`
  );
  if (!place) throw new Error(`${card.name} is not in the deck's view`);
  return place.querySelector<HTMLElement>("*") ?? place;
}

const passOver = (card: DeckCard) =>
  fireEvent.pointerOver(placeOf(card), { pointerType: "mouse" });
const rest = () => act(() => vi.advanceTimersByTime(REST_MS));

/** Rests the pointer on a card. */
function pointAt(card: DeckCard) {
  passOver(card);
  rest();
}

beforeAll(async () => {
  await Promise.all(
    [
      cardPanelCode,
      deckTableViewCode,
      secondaryZoneCode,
      stacksViewCode,
      textViewCode,
    ].map((code) => code.load())
  );
});

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  setScreenWidth(1440);
  useCardInViewStore.setState({ cardId: null });
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
  useBuilderPanelsPreferencesStore.setState(
    useBuilderPanelsPreferencesStore.getInitialState(),
    true
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the card panel's toggle", () => {
  it("opens the panel, which says how to fill it, and closes it", async () => {
    openEditor("list");
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(panel()).toBeNull();

    await openPanel();

    expect(toggle()).toHaveAttribute("aria-pressed", "true");
    expect(panel()).toHaveTextContent(
      "Point at a card of the deck, or reach it with Tab, to see it here."
    );

    fireEvent.click(toggle());
    expect(panel()).toBeNull();
  });

  it("stays on the page in the Sideboard, whose cards the panel shows too", async () => {
    openEditor("list");
    await openPanel();
    fireEvent.click(screen.getByRole("button", { name: /^Sideboard/ }));

    pointAt(PONDER);

    expect(cardShown()).toBe("Ponder");
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
  });

  it("speaks French", async () => {
    openEditor("list", { locale: "fr" });
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Fiche de la carte" }))
    );
    expect(
      screen.getByRole("region", { name: "Fiche de la carte" })
    ).toHaveTextContent("Survolez une carte du deck");
  });
});

describe("the card in the panel", () => {
  it.each(["list", "grid", "stacks", "table", "text"] as const)(
    "is the one the pointer rests on in the %s view, and stays once the pointer has left",
    async (view) => {
      openEditor(view);
      await openPanel();

      pointAt(SOL_RING);
      expect(cardShown()).toBe("Sol Ring");

      fireEvent.pointerOver(document.body);
      rest();
      expect(cardShown()).toBe("Sol Ring");
    }
  );

  it.each(["list", "text"] as const)(
    "can be the commander in the %s view",
    async (view) => {
      openEditor(view);
      await openPanel();
      pointAt(TALRAND);
      expect(cardShown()).toBe("Talrand, Sky Summoner");
    }
  );

  it("is the one the keyboard focus reaches, at once", async () => {
    openEditor("list");
    await openPanel();
    act(() => screen.getByRole("button", { name: "Remove Negate" }).focus());
    expect(cardShown()).toBe("Negate");
  });

  it("is not one the pointer only crosses on its way to another, or out of the deck", async () => {
    openEditor("list");
    await openPanel();
    pointAt(SOL_RING);

    passOver(NEGATE);
    fireEvent.pointerLeave(placeOf(NEGATE).closest("[role=none]") ?? document);
    rest();

    expect(cardShown()).toBe("Sol Ring");
  });

  it("is there when the panel opens after the player reached it", async () => {
    openEditor("list");
    pointAt(NEGATE);
    await openPanel();
    expect(cardShown()).toBe("Negate");
  });

  it("is not announced as the pointer moves", async () => {
    openEditor("list");
    await openPanel();
    pointAt(SOL_RING);
    const region = panel();
    expect(region?.closest("[aria-live]")).toBeNull();
    expect(
      region?.querySelector("[aria-live], [role=status], output")
    ).toBeNull();
  });
});

describe("what the panel says of a card", () => {
  it("is its type, Oracle text, price, ownership and links", async () => {
    useCollectionStore.setState({
      collectionCards: {
        [SOL_RING.scryfallId ?? ""]: {
          scryfallId: SOL_RING.scryfallId ?? "",
          id: "owned-sol-ring",
          name: "Sol Ring",
          quantity: 2,
          foil: false,
          condition: null,
          acquiredAt: null,
          price: null,
          imageUri: "",
          createdAt: new Date(0),
        },
      },
    });
    openEditor("text");
    await openPanel();
    pointAt(SOL_RING);

    const region = panel() ?? document.body;
    expect(region).toHaveTextContent("Artifact");
    expect(region).toHaveTextContent("{T}: Add {C}{C}.");
    expect(region).toHaveTextContent(/USD\s1\.50/);
    expect(region).toHaveTextContent("Owned");
    expect(
      within(region).getByRole("button", { name: "Show rulings" })
    ).toBeInTheDocument();
    expect(
      within(region).getByRole("link", { name: /Scryfall/ })
    ).toHaveAttribute(
      "href",
      "https://scryfall.com/card/11111111-1111-4111-8111-111111111111"
    );
    expect(
      within(region).getByRole("link", { name: /EDHREC/ })
    ).toHaveAttribute("href", "https://edhrec.com/route/?cc=Sol%20Ring");
  });

  it("is that it has no price when the deck holds none", async () => {
    openEditor("list");
    await openPanel();
    pointAt(NEGATE);
    expect(panel()).toHaveTextContent("Price unknown");
  });

  it("is both faces of a double-faced card", async () => {
    const front = {
      name: "Delver of Secrets",
      manaCost: "{U}",
      typeLine: "Creature — Human Wizard",
      oracleText: "Look at the top card of your library.",
      imageUri: "/images/delver.webp",
      artCropUri: "",
    };
    const back = {
      ...front,
      name: "Insectile Aberration",
      manaCost: "",
      typeLine: "Creature — Human Insect",
      oracleText: "Flying",
      imageUri: "/images/aberration.webp",
    };
    const delver = aDeckCard({
      id: "delver",
      imageUri: "/images/delver.webp",
      name: "Delver of Secrets // Insectile Aberration",
      cardFaces: [front, back],
    });
    openEditor("list", { deck: { cards: [delver] } });
    await openPanel();
    pointAt(delver);

    const region = panel() ?? document.body;
    expect(
      within(region)
        .getAllByRole("heading")
        .map((heading) => heading.textContent)
    ).toEqual(["Delver of Secrets", "Insectile Aberration"]);
    expect(region).toHaveTextContent("Flying");
    expect(region.querySelectorAll("img[src*='/images/']")).toHaveLength(2);
  });
});

describe("the deck beside the panel", () => {
  it("is not drawn again as the pointer moves over its cards", async () => {
    let draws = 0;
    const base = aDeck({ cards: [SOL_RING, NEGATE] });
    // The editor reads the format at each of its renders; the panel never does.
    const deck: Deck = {
      ...base,
      get format() {
        draws += 1;
        return base.format;
      },
    };
    renderWithProviders(
      <DndContext>
        <DeckEditor deck={deck} onRemoveCard={vi.fn()} />
      </DndContext>
    );
    await openPanel();
    expect(draws).toBeGreaterThan(0);
    draws = 0;

    pointAt(SOL_RING);
    pointAt(NEGATE);

    expect(cardShown()).toBe("Negate");
    expect(draws).toBe(0);
  });
});

describe("the preview that follows the pointer", () => {
  /** The preview's image: the list has no other. */
  const preview = () =>
    document.querySelector("body > div.fixed img[alt='Sol Ring']");

  function hover() {
    const row = screen
      .getByRole("button", { name: "Remove Sol Ring" })
      .closest("[data-actions]");
    if (!row) throw new Error("Sol Ring has no row");
    fireEvent.mouseEnter(row, { clientX: 10, clientY: 10 });
    rest();
  }

  it("shows while the panel is closed, and gives way when it opens", async () => {
    openEditor("list");
    hover();
    expect(preview()).toBeInTheDocument();

    await openPanel();
    expect(preview()).toBeNull();
    hover();
    expect(preview()).toBeNull();
  });

  it("stays on a screen too narrow for the panel, whatever was chosen on a wider one", async () => {
    openEditor("list");
    await openPanel();
    act(() => setScreenWidth(1000));

    expect(panel()).toBeNull();
    hover();
    expect(preview()).toBeInTheDocument();
  });
});

describe("a deck opened with the panel left open", () => {
  it("has it open again", async () => {
    useBuilderPanelsPreferencesStore.getState().toggleCardPanel();
    openEditor("list");
    expect(panel()).toBeInTheDocument();
    fireEvent.click(toggle());
    expect(panel()).toBeNull();
  });
});
