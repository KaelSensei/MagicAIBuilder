/**
 * What the editor calls a card a French player meets away from its own row
 * (I-04 AC-04-08, WCAG 2.2 SC 2.4.6): the side Turn over leads to, the command
 * zone, and the dialog and messages of "Add to another deck…". Each used the
 * English name beside a row that showed the French one.
 *
 * Sociable: the real editor, rows, dialog and stores inside a real `DndContext`;
 * the card cache answers with three French printings, and the deck and
 * collection routes with a refusal.
 */
import { DndContext } from "@dnd-kit/core";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastContainer } from "@/components/ui/Toast";
import { useToastStore } from "@/hooks/useToast";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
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
import { addToOtherDeckDialogCode } from "./AddToOtherDeckDialogSlot";
import { DeckEditor } from "./DeckEditor";

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  usePathname: () => "/fr/builder/deck-1",
}));

const DELVER_NAME = "Delver of Secrets // Insectile Aberration";

const FRENCH_PRINTINGS = [
  aScryfallCard({
    id: "fr-delver",
    name: DELVER_NAME,
    lang: "fr",
    card_faces: [
      {
        name: "Delver of Secrets",
        type_line: "Creature — Human Wizard",
        printed_name: "Fouilleur de secrets",
      },
      {
        name: "Insectile Aberration",
        type_line: "Creature — Human Insect",
        printed_name: "Aberration insectile",
      },
    ],
  }),
  aScryfallCard({
    id: "fr-counterspell",
    name: "Counterspell",
    lang: "fr",
    printed_name: "Contresort",
  }),
  aScryfallCard({
    id: "fr-talrand",
    name: "Talrand, Sky Summoner",
    lang: "fr",
    printed_name: "Talrand, invocateur du ciel",
  }),
];

setupMsw(
  http.get("/api/cache/search", () =>
    HttpResponse.json({
      hit: true,
      data: {
        ...EMPTY_SEARCH_RESPONSE,
        total_cards: FRENCH_PRINTINGS.length,
        data: FRENCH_PRINTINGS,
      },
    })
  ),
  http.get("/api/decks", () => HttpResponse.json([])),
  http.post("/api/collection", () =>
    HttpResponse.json({ error: "Failed" }, { status: 500 })
  )
);

/** A face with only what its row and its image need. */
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

/** Delver of Secrets, a transforming double-faced card (CR 712.1). */
const DELVER = aDeckCard({
  id: "delver",
  name: DELVER_NAME,
  cardFaces: [
    aFace("Delver of Secrets", "/front.jpg"),
    aFace("Insectile Aberration", "/back.jpg"),
  ],
});
const COUNTERSPELL = aDeckCard({ id: "counter", name: "Counterspell" });
const TALRAND = aDeckCard({ id: "talrand", name: "Talrand, Sky Summoner" });

function openInFrench(viewMode: DeckViewMode, deck: Partial<Deck>) {
  const opened = aDeck({ id: "deck-1", cards: [], ...deck });
  useDeckViewPreferencesStore.setState({ viewMode });
  useDeckStore.setState({
    decks: { [opened.id]: opened },
    activeDeckId: opened.id,
  });
  renderWithProviders(
    <>
      <DndContext>
        <DeckEditor
          deck={opened}
          onRemoveCard={vi.fn()}
          onCardClick={vi.fn()}
        />
      </DndContext>
      <ToastContainer />
    </>,
    {
      locale: "fr",
      session: { user: { id: "player" }, expires: "2099-01-01" },
    }
  );
  return userEvent.setup();
}

beforeAll(() => addToOtherDeckDialogCode.load());

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
  useDeckViewPreferencesStore.setState(
    useDeckViewPreferencesStore.getInitialState(),
    true
  );
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("the names the editor gives in French", () => {
  it.each<DeckViewMode>(["grid", "list"])(
    "turns a double-faced card to its French sides in the %s",
    async (view) => {
      const user = openInFrench(view, { cards: [DELVER] });

      await user.click(
        await screen.findByRole("button", {
          name: "Retourner : Aberration insectile",
        })
      );

      expect(
        screen.getByRole("button", {
          name: "Voir le recto : Fouilleur de secrets",
        })
      ).toBeVisible();
    }
  );

  it("shows the French name of the side turned up in the list", async () => {
    const user = openInFrench("list", { cards: [DELVER] });

    await user.click(
      await screen.findByRole("button", {
        name: "Retourner : Aberration insectile",
      })
    );

    expect(screen.getByText("Aberration insectile")).toBeVisible();
  });

  it("names the commander's banner and its remove button", async () => {
    openInFrench("grid", { commander: TALRAND });

    expect(
      await screen.findByRole("group", { name: "Talrand, invocateur du ciel" })
    ).toBeVisible();
    expect(
      screen.getByRole("button", {
        name: "Changer l'édition de Talrand, invocateur du ciel",
      })
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /Sky Summoner/ })
    ).not.toBeInTheDocument();
  });

  it("titles the dialog of Add to another deck", async () => {
    const user = openInFrench("list", { cards: [COUNTERSPELL] });
    await user.click(
      await screen.findByRole("button", {
        name: "Plus d’actions pour Contresort",
      })
    );

    await user.click(
      await screen.findByRole("menuitem", { name: "Ajouter à un autre deck…" })
    );

    expect(
      await screen.findByRole("dialog", {
        name: "Ajouter Contresort à un autre deck",
      })
    ).toBeVisible();
  });

  it("names the card in the answer of Add to my collection", async () => {
    const user = openInFrench("list", { cards: [COUNTERSPELL] });
    await user.click(
      await screen.findByRole("button", {
        name: "Plus d’actions pour Contresort",
      })
    );

    await user.click(
      await screen.findByRole("menuitem", { name: "Ajouter à ma collection" })
    );

    expect(
      await screen.findByText(
        "Impossible d’ajouter Contresort à votre collection."
      )
    ).toBeVisible();
  });
});
