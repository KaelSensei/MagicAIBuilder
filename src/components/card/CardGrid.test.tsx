/**
 * Characterization of what the search grid renders for a double-faced card (master plan CC-01).
 *
 * `CardGrid` builds the two faces with the catalog's `buildCardFaces` (`lib/scryfall/faces.ts`,
 * moved there by CC-04) and hands them to `CardImage`, which renders `CardFlip`. These tests pin
 * the surface a player sees, so the face mapping can change home without changing it. Those
 * tests render for a guest with an empty collection store, so the collection badge and the
 * quick-add button render nothing; the last block signs a player in to check how the tile reveals
 * the quick-add button.
 *
 * The transform, modal and split cards are the recorded catalog fixtures; the expected URLs are
 * written out so a test reads as what the player's browser requests.
 *
 * @module components/card/CardGrid.test
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { RECORDED_CATALOG_CARDS } from "@/lib/scryfall/fixtures/catalog-cards-v1";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { renderWithProviders } from "@/test/render";
import { CardGrid } from "./CardGrid";

/** Delver of Secrets // Insectile Aberration: a transform card (CR 712.1). */
const DELVER: ScryfallCard = RECORDED_CATALOG_CARDS.transform;
/** Valakut Awakening // Valakut Stoneforge: a modal double-faced card with a land back (CR 712.3). */
const VALAKUT: ScryfallCard = RECORDED_CATALOG_CARDS.modalDoubleFaced;
/** Fire // Ice: a split card (CR 709.1), two faces on one side, so no flip. */
const FIRE_ICE: ScryfallCard = RECORDED_CATALOG_CARDS.split;

const DELVER_FRONT_GRID =
  "https://cards.scryfall.io/grid/front/6/9/6904ea20-e504-47da-95a0-08739fdde260.webp?1783908173";
const DELVER_BACK_GRID =
  "https://cards.scryfall.io/grid/back/6/9/6904ea20-e504-47da-95a0-08739fdde260.webp?1783908173";
const FIRE_ICE_GRID =
  "https://cards.scryfall.io/grid/front/1/8/18303862-4726-4136-814f-157aa7006579.webp?1783918420";

/** Renders the grid for a guest with an empty collection; returns the click spy. */
function renderGrid(cards: readonly ScryfallCard[]) {
  const onCardClick = vi.fn();
  renderWithProviders(<CardGrid cards={cards} onCardClick={onCardClick} />, {
    session: null,
  });
  return onCardClick;
}

describe("CardGrid — a double-faced card", () => {
  it("shows the front face's own grid image, named after the face and not the card", () => {
    renderGrid([DELVER]);

    expect(screen.getByAltText("Delver of Secrets")).toHaveAttribute(
      "src",
      DELVER_FRONT_GRID
    );
    expect(
      screen.queryByAltText("Delver of Secrets // Insectile Aberration")
    ).toBeNull();
    expect(
      screen.queryByText("Delver of Secrets // Insectile Aberration")
    ).toBeNull();
  });

  it("mounts the back face behind the front, hidden from assistive technology", () => {
    renderGrid([DELVER]);

    const back = screen.getByAltText("Insectile Aberration");
    expect(back).toHaveAttribute("src", DELVER_BACK_GRID);
    expect(back.closest("[aria-hidden]")).toHaveAttribute(
      "aria-hidden",
      "true"
    );
  });

  it("offers one flip control named after the hidden face; the press names the shown face", () => {
    const onCardClick = renderGrid([DELVER]);
    expect(
      screen.getByRole("button", { name: "Choose a printing of Delver of Secrets" })
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Turn over: Insectile Aberration" })
    );

    expect(
      screen.getByRole("button", { name: "Show front: Delver of Secrets" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Choose a printing of Insectile Aberration" })
    ).toBeInTheDocument();
    expect(onCardClick).not.toHaveBeenCalled();
  });

  it("hands over the whole card, not the shown face, when the flipped card is clicked", () => {
    const onCardClick = renderGrid([DELVER]);
    fireEvent.click(
      screen.getByRole("button", { name: "Turn over: Insectile Aberration" })
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Choose a printing of Insectile Aberration" })
    );

    expect(onCardClick).toHaveBeenCalledTimes(1);
    expect(onCardClick).toHaveBeenCalledWith(DELVER);
  });

  it("marks a transform card as double-faced and a modal card with a land back as a flexible land", () => {
    renderGrid([DELVER, VALAKUT]);

    // The marks are drawn for the eye; their words are for a screen reader.
    expect(screen.getByText("△▽")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("Double-faced card")).toBeInTheDocument();
    expect(screen.getByText("△▽ LAND")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("Flexible land (MDFC)")).toBeInTheDocument();
  });

  it("marks a modal card whose back is a spell as plain double-faced", () => {
    const spellBothSides = aScryfallCard({
      layout: "modal_dfc",
      card_faces: [
        { name: "Front spell", type_line: "Instant" },
        { name: "Back spell", type_line: "Sorcery" },
      ],
    });

    renderGrid([spellBothSides]);

    expect(screen.getByText("Double-faced card")).toBeInTheDocument();
    expect(screen.queryByText("Flexible land (MDFC)")).toBeNull();
  });

  it("builds each face's image from the card id and its side when a face lists no images", () => {
    const bareFaces = aScryfallCard({
      id: "0f0f0f0f-0000-4000-8000-000000000002",
      layout: "transform",
      card_faces: [{ name: "Front" }, { name: "Back" }],
    });

    renderGrid([bareFaces]);

    expect(screen.getByAltText("Front")).toHaveAttribute(
      "src",
      "https://cards.scryfall.io/grid/front/0/f/0f0f0f0f-0000-4000-8000-000000000002.webp"
    );
    expect(screen.getByAltText("Back")).toHaveAttribute(
      "src",
      "https://cards.scryfall.io/grid/back/0/f/0f0f0f0f-0000-4000-8000-000000000002.webp"
    );
  });

  it("shows a split card, which has faces but no double-faced layout, as one image named after the card", () => {
    renderGrid([FIRE_ICE]);

    expect(screen.getByAltText("Fire // Ice")).toHaveAttribute(
      "src",
      FIRE_ICE_GRID
    );
    expect(screen.queryByRole("button", { name: /^Turn over:/ })).toBeNull();
    expect(screen.queryByText("Double-faced card")).toBeNull();
  });
});

/** A signed-in player, for whom each tile offers the "Own" quick-add button. */
const SIGNED_IN = {
  user: { id: "player-1", name: "Player" },
  expires: "2099-01-01T00:00:00.000Z",
};

/**
 * I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7): the tile hides the "Own"
 * button until a pointer hovers it. jsdom computes no stylesheet, so these
 * tests read the reveal classes; `e2e/collection.authed.spec.ts` measures the
 * real page.
 */
// I-117 requirement 4.2: two or three columns at 360 px, no card under 140 px.
// Three columns at 360 px left each card about 108 px wide.
describe("CardGrid — columns on a phone (I-117 4.2)", () => {
  it("shows two columns below 400 px and three from 400 px", () => {
    renderGrid([FIRE_ICE]);

    const grid = screen.getByRole("button", { name: /Fire \/\/ Ice/ }).closest(".grid");
    expect(grid).toHaveClass("grid-cols-2", "min-[400px]:grid-cols-3");
    expect(grid).not.toHaveClass("grid-cols-3");
  });
});

describe("CardGrid — the quick-add-to-collection button", () => {
  it("shows the Own button when keyboard focus reaches it", () => {
    renderWithProviders(<CardGrid cards={[FIRE_ICE]} />, { session: SIGNED_IN });

    expect(screen.getByRole("button", { name: "Own Fire // Ice" })).toHaveClass(
      "focus-visible:opacity-100"
    );
  });

  // A touch screen has no hover, so a control revealed on hover alone never
  // appears there.
  it("keeps the Own button visible on screens without hover", () => {
    renderWithProviders(<CardGrid cards={[FIRE_ICE]} />, { session: SIGNED_IN });

    expect(screen.getByRole("button", { name: "Own Fire // Ice" })).toHaveClass(
      "[@media(hover:none)]:opacity-100"
    );
  });
});

describe("CardGrid — what a press says", () => {
  it.each([
    ["en", undefined, "Choose a printing of Sol Ring"],
    ["fr", undefined, "Choisir l’édition de Sol Ring"],
    ["fr", "commander", "Choisir Sol Ring comme commandant"],
    ["fr", "partner", "Choisir Sol Ring comme partenaire"],
    ["fr", "companion", "Choisir Sol Ring comme compagnon"],
  ] as const)(
    "names the result's press in %s for %s: %s",
    (locale, press, name) => {
      renderWithProviders(
        <CardGrid
          cards={[aScryfallCard({ name: "Sol Ring" })]}
          onCardClick={vi.fn()}
          press={press}
        />,
        { session: null, locale }
      );

      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
  );
});
