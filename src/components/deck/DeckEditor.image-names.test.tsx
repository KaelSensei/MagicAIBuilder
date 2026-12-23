/**
 * What a screen reader hears on a card's image in the deck (I-04 AC-04-07 and
 * AC-04-08, WCAG 2.2 SC 2.4.6 and 4.1.2): the action its press does, in the
 * player's language, with the name the player knows the card by.
 *
 * The image opens the choice of a printing. It used to say "Add <name> to
 * deck", in English on every page, for a card the deck already held.
 *
 * Sociable: the real editor, tiles and stores inside a real `DndContext`; the
 * card cache answers with one French printing.
 */
import { DndContext } from "@dnd-kit/core";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckEditor } from "./DeckEditor";
import { secondaryZoneCode } from "./SecondaryZoneContentSlot";

const FRENCH_COUNTERSPELL = aScryfallCard({
  id: "contresort",
  name: "Counterspell",
  lang: "fr",
  printed_name: "Contresort",
});

setupMsw(
  http.get("/api/cache/search", () =>
    HttpResponse.json({
      hit: true,
      data: {
        ...EMPTY_SEARCH_RESPONSE,
        total_cards: 1,
        data: [FRENCH_COUNTERSPELL],
      },
    })
  )
);

const COUNTERSPELL = aDeckCard({ id: "counter", name: "Counterspell" });

const onCardClick = vi.fn();

function openGrid(
  deck: Partial<Deck>,
  {
    locale = "en",
    zone = "main",
  }: {
    readonly locale?: TestLocale;
    readonly zone?: "main" | "sideboard";
  } = {}
) {
  return renderWithProviders(
    <DndContext>
      <DeckEditor
        deck={aDeck({ cards: [], ...deck })}
        onRemoveCard={() => undefined}
        onCardClick={onCardClick}
        activeZone={zone}
      />
    </DndContext>,
    { locale, session: null }
  );
}

beforeAll(() => secondaryZoneCode.load());

beforeEach(() => {
  onCardClick.mockClear();
  useDeckViewPreferencesStore.setState(
    { ...useDeckViewPreferencesStore.getInitialState(), viewMode: "grid" },
    true
  );
});

/** A face with only what its image needs. */
function aFace(name: string, imageUri: string) {
  return {
    name,
    imageUri,
    typeLine: "",
    manaCost: "",
    oracleText: "",
    artCropUri: "",
  };
}

describe("the name of a card's image in the deck", () => {
  it("says a press changes the card's printing, not that it adds the card", async () => {
    openGrid({ cards: [COUNTERSPELL] });

    await userEvent.click(
      screen.getByRole("button", {
        name: "Change the printing of Counterspell",
      })
    );

    expect(onCardClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: "counter" })
    );
    expect(screen.queryByRole("button", { name: /^Add / })).toBeNull();
  });

  it("reads in French, with the French name of the card", async () => {
    openGrid({ cards: [COUNTERSPELL] }, { locale: "fr" });

    expect(
      await screen.findByRole("button", {
        name: "Changer l'édition de Contresort",
      })
    ).toBeVisible();
  });

  it("names the sideboard's images the same way", async () => {
    openGrid(
      { cards: [{ ...COUNTERSPELL, zone: "sideboard" }] },
      { locale: "fr", zone: "sideboard" }
    );

    expect(
      await screen.findByRole("button", {
        name: "Changer l'édition de Contresort",
      })
    ).toBeVisible();
  });

  it("names the command zone's images the same way", () => {
    openGrid({ commander: aDeckCard({ id: "talrand", name: "Talrand" }) });

    expect(
      screen.getByRole("button", { name: "Change the printing of Talrand" })
    ).toBeVisible();
  });

  it("keeps the whole card's name once a double-faced card is turned over", async () => {
    openGrid({
      cards: [
        aDeckCard({
          id: "delver",
          name: "Delver of Secrets // Insectile Aberration",
          cardFaces: [
            aFace("Delver of Secrets", "/front.jpg"),
            aFace("Insectile Aberration", "/back.jpg"),
          ],
        }),
      ],
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Turn over: Insectile Aberration" })
    );

    expect(
      screen.getByRole("button", {
        name: "Change the printing of Delver of Secrets // Insectile Aberration",
      })
    ).toBeVisible();
  });
});
