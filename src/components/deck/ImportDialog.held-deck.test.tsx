/**
 * The import preview over a deck that already holds cards, such as a guest's
 * own deck when the landing page's "Import a list" opens it: the list joins
 * that deck, and its commander takes the seat of the one there. The preview
 * names both before anything is written (I-39 requirement 1.2).
 *
 * Sociable: the real dialog, lookup and deck store over the guest deck, which
 * makes no request. MSW answers at the HTTP boundary for Scryfall and for the
 * reading of a deck's address.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import type { UrlImportResult } from "@/lib/import/url-import";
import { SCRYFALL_API } from "@/lib/scryfall/constants";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { TestLocale } from "@/test/intl-catalogs";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { ImportDialog } from "./ImportDialog";

const KRENKO = aScryfallCard({
  id: "krenko",
  name: "Krenko, Mob Boss",
  type_line: "Legendary Creature — Goblin Warrior",
});
const SOL_RING = aScryfallCard({
  id: "sol-ring",
  name: "Sol Ring",
  type_line: "Artifact",
});
const TALRAND = aDeckCard({
  id: "talrand",
  name: "Talrand, Sky Summoner",
  typeLine: "Legendary Creature — Merfolk Wizard",
});

const KRENKO_LIST = "Commander\n1 Krenko, Mob Boss\n\nDeck\n1 Sol Ring";
const KRENKO_DECK: UrlImportResult = {
  name: "Goblins",
  source: "archidekt",
  cards: [
    {
      name: "Krenko, Mob Boss",
      quantity: 1,
      isCommander: true,
      isPartner: false,
      zone: "main",
    },
  ],
  ignored: [],
};

const JOINS = "The list joins “My brew”, which already holds cards.";
const TAKES_THE_PLACE =
  "The list’s commander or companion takes the place of: Talrand, Sky Summoner.";

setupMsw(
  http.post("/api/import/url", () => HttpResponse.json(KRENKO_DECK)),
  http.post(`${SCRYFALL_API}/cards/collection`, () =>
    HttpResponse.json({
      object: "list",
      not_found: [],
      data: [KRENKO, SOL_RING],
    })
  )
);

/** Opens the import over the guest deck "My brew", holding what `held` says. */
function openImport(held: Partial<Deck>, locale: TestLocale = "en") {
  useDeckStore.setState({
    decks: {
      [GUEST_DECK_ID]: aDeck({ id: GUEST_DECK_ID, name: "My brew", ...held }),
    },
    activeDeckId: GUEST_DECK_ID,
  });
  renderWithProviders(<ImportDialog open onOpenChange={vi.fn()} />, { locale });
  return userEvent.setup();
}

function openDeck(): Deck | null {
  return useDeckStore.getState().getActiveDeck();
}

describe("ImportDialog, over a deck that already holds cards", () => {
  it("names the deck the list joins and the commander that leaves, and changes nothing before the press", async () => {
    const user = openImport({ commander: TALRAND });
    await user.click(screen.getByRole("textbox"));
    await user.paste(KRENKO_LIST);
    await user.click(screen.getByRole("button", { name: "Preview decklist" }));

    expect(await screen.findByText(JOINS)).toBeVisible();
    const note = screen.getByText(TAKES_THE_PLACE);
    expect(note).toBeVisible();
    expect(openDeck()?.commander?.name).toBe("Talrand, Sky Summoner");
    expect(openDeck()?.cards).toEqual([]);

    await user.click(
      screen.getByRole("button", { name: "Import this preview" })
    );

    await waitFor(() =>
      expect(openDeck()?.commander?.name).toBe("Krenko, Mob Boss")
    );
    // The note tells what this import replaced, not what the deck holds since.
    expect(note).toHaveTextContent(TAKES_THE_PLACE);
  });

  it("says it for a deck fetched from its address", async () => {
    const user = openImport({ commander: TALRAND });
    await user.click(screen.getByRole("button", { name: "From URL" }));
    await user.type(
      screen.getByRole("textbox", { name: /moxfield publicId/ }),
      "https://archidekt.com/decks/1"
    );
    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(await screen.findByText(JOINS)).toBeVisible();
    expect(screen.getByText(TAKES_THE_PLACE)).toBeVisible();
    expect(openDeck()?.commander?.name).toBe("Talrand, Sky Summoner");
  });

  it("says it in French", async () => {
    const user = openImport({ commander: TALRAND }, "fr");
    await user.click(screen.getByRole("textbox"));
    await user.paste(KRENKO_LIST);
    await user.click(
      screen.getByRole("button", { name: "Prévisualiser la liste" })
    );

    expect(
      await screen.findByText(
        "La liste rejoint « My brew », qui contient déjà des cartes."
      )
    ).toBeVisible();
    expect(
      screen.getByText(
        "Le commandant ou le compagnon de la liste prend la place de : Talrand, Sky Summoner."
      )
    ).toBeVisible();
  });

  it("speaks of no card that leaves when the list takes no seat", async () => {
    const user = openImport({ commander: TALRAND });
    await user.click(screen.getByRole("textbox"));
    await user.paste("1 Sol Ring");
    await user.click(screen.getByRole("button", { name: "Preview decklist" }));

    expect(await screen.findByText(JOINS)).toBeVisible();
    expect(screen.queryByText(/takes the place of/)).not.toBeInTheDocument();
  });

  it("says nothing over an empty deck", async () => {
    const user = openImport({});
    await user.click(screen.getByRole("textbox"));
    await user.paste(KRENKO_LIST);
    await user.click(screen.getByRole("button", { name: "Preview decklist" }));

    await screen.findByRole("button", { name: "Import this preview" });
    expect(screen.queryByText(/The list joins/)).not.toBeInTheDocument();
    expect(screen.queryByText(/takes the place of/)).not.toBeInTheDocument();
  });
});
