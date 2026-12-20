/**
 * The page that completes a deck from the collection (I-76 slice 8, first part). The two routes and
 * Scryfall are served by MSW.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { CompletionAnswer } from "@/lib/deck/completion-answer";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckCompletion } from "./DeckCompletion";

const server = setupMsw();
const STONE_ID = "00000000-0000-4000-8000-000000000001";

function anAnswer(overrides: Partial<CompletionAnswer> = {}): CompletionAnswer {
  return {
    deckName: "Talrand",
    ruleVersion: 1,
    bracket: 2,
    openSlots: 20,
    landSlots: 6,
    slotsLeft: 13,
    ownedCards: 40,
    ownedCardsRead: 40,
    lines: [
      {
        scryfallId: STONE_ID,
        name: "Mind Stone",
        typeLine: "Artifact",
        manaValue: 2,
        availability: "ownedMayBeInAnotherDeck",
        fills: [
          { role: "ramp", line: "{T}: Add {C}.", from: 3, min: 9, max: 13 },
          {
            role: "cardDraw",
            line: "Draw a card.",
            from: 1,
            min: 10,
            max: null,
          },
        ],
      },
    ],
    combos: { state: "checked", heldBack: [] },
    landFormula: { kind: "known", lands: 38.46 },
    figures: {
      before: { averageManaValue: 3.1, gameChangers: 1 },
      after: { averageManaValue: 2.95, gameChangers: 2 },
      gameChangerLimit: 3,
    },
    meter: [
      { role: "ramp", before: 3, after: 4, min: 9, max: 13 },
      { role: "cardDraw", before: 1, after: 12, min: 10, max: null },
    ],
    shortfalls: [
      { role: "ramp", missing: 5, because: "noCandidate" },
      { role: "protection", missing: 1, because: "noSlot" },
    ],
    ...overrides,
  };
}

function answers(body: object, status = 200) {
  server.use(
    http.get("*/api/decks/deck-1/completion", () =>
      HttpResponse.json(body, { status })
    )
  );
}

/** Serves the card and the deck's add, and keeps what was added. */
function acceptsCards(status = 201) {
  const added: unknown[] = [];
  server.use(
    http.get(`https://api.scryfall.com/cards/${STONE_ID}`, () =>
      HttpResponse.json(
        aScryfallCard({
          id: STONE_ID,
          name: "Mind Stone",
          type_line: "Artifact",
          game_changer: true,
        })
      )
    ),
    http.get(
      "*/api/cache/cards",
      () => new HttpResponse(null, { status: 404 })
    ),
    http.post("*/api/decks/deck-1/cards", async ({ request }) => {
      added.push(await request.json());
      return HttpResponse.json({ id: "row-1", version: 2 }, { status });
    })
  );
  return added;
}

const open = (locale?: TestLocale) =>
  renderWithProviders(<DeckCompletion deckId="deck-1" />, { locale });

describe("the proposal", () => {
  it("names the deck, the bracket, and each card with the jobs it does and why", async () => {
    answers(anAnswer());
    open();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Complete Talrand" })
    ).toBeInTheDocument();
    expect(screen.getByText(/still lacks at Bracket 2/)).toBeInTheDocument();
    const [card] = within(
      screen.getByRole("list", { name: "Proposed cards" })
    ).getAllByRole("listitem");
    expect(card).toHaveTextContent("Mind Stone");
    expect(card).toHaveTextContent("Ramp: 3 → 4, aiming at 9 to 13");
    expect(card).toHaveTextContent("{T}: Add {C}.");
    expect(card).toHaveTextContent("Card draw: 1 → 2, aiming at 10 or more");
  });

  it("says what it keeps for lands, what it leaves and what stays short", async () => {
    answers(anAnswer());
    open();

    expect(
      await screen.findByText(/6 slots are kept for lands/)
    ).toBeInTheDocument();
    expect(screen.getByText(/13 slots are left/)).toBeInTheDocument();
    expect(screen.getByText(/Ramp: 5 missing\. No other/)).toBeInTheDocument();
    expect(
      screen.getByText(/Protection: 1 missing\. The deck has no slot/)
    ).toBeInTheDocument();
    expect(screen.queryByText(/combos/)).toBeNull();
    expect(screen.queryByText(/different cards were read/)).toBeNull();
  });

  it("gives Karsten's land count for the completed deck beside the land slots (6.2)", async () => {
    answers(anAnswer());
    open();

    expect(
      await screen.findByText(
        "6 slots are kept for lands. Karsten's formula for the completed deck: 38.46 lands."
      )
    ).toBeInTheDocument();
  });

  it("reads Karsten's land count in French", async () => {
    answers(anAnswer());
    open("fr");

    expect(
      await screen.findByText(
        "6 places sont gardées pour des terrains. Formule de Karsten pour le deck complété : 38,46 terrains."
      )
    ).toBeInTheDocument();
  });

  it.each([
    [
      "the formula has no answer",
      { kind: "unknown", reason: "not-a-mana-value" } as const,
    ],
    ["the deck is not a Commander deck", null],
  ])(
    "keeps the land line without Karsten's count when %s",
    async (_case, landFormula) => {
      answers(anAnswer({ landFormula }));
      open();

      expect(
        await screen.findByText("6 slots are kept for lands.")
      ).toBeInTheDocument();
      expect(screen.queryByText(/Karsten/)).toBeNull();
    }
  );

  it("shows no land line, and so no formula, when no slot is kept for lands", async () => {
    answers(anAnswer({ landSlots: 0 }));
    open();

    expect(await screen.findByText(/13 slots are left/)).toBeInTheDocument();
    expect(screen.queryByText(/Karsten/)).toBeNull();
  });

  it("names the cards kept out because they finish a two-card combo", async () => {
    answers(
      anAnswer({
        combos: {
          state: "checked",
          heldBack: [{ name: "Demonic Consultation", with: "Thassa's Oracle" }],
        },
      })
    );
    open();

    expect(
      await screen.findByText(
        "Demonic Consultation is left out: with Thassa's Oracle it makes a two-card infinite combo, which Bracket 2 does not expect."
      )
    ).toBeInTheDocument();
  });

  it("says when combos were not checked", async () => {
    answers(anAnswer({ combos: { state: "notChecked", heldBack: [] } }));
    open();

    expect(
      await screen.findByText(/Two-card combos were not checked/)
    ).toBeInTheDocument();
  });

  it("says when only a part of the collection was read", async () => {
    answers(anAnswer({ ownedCards: 900, ownedCardsRead: 750 }));
    open();

    expect(
      await screen.findByText(/750 of your 900 different cards were read/)
    ).toBeInTheDocument();
  });

  it("reads in French", async () => {
    answers(anAnswer());
    open("fr");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Compléter Talrand",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Accélération de mana : 3 → 4, visé : 9 à 13/)
    ).toBeInTheDocument();
  });
});

describe("with nothing to propose", () => {
  it.each([
    [
      "the deck is full",
      { openSlots: 0 },
      "This deck already has all its cards.",
    ],
    ["the collection is empty", { ownedCards: 0 }, /Your collection is empty/],
    ["no owned card fits", {}, /No card you own fills/],
  ])("says that %s", async (_case, overrides, text) => {
    answers(anAnswer({ lines: [], shortfalls: [], ...overrides }));
    open();

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Proposed cards" })).toBeNull();
  });
});

describe("the figures of a deck with no proposed card", () => {
  it.each([
    [
      "en",
      "Average mana value: 3.10",
      "Game Changers: 1. Bracket 3 allows up to 3.",
    ],
    [
      "fr",
      "Valeur de mana moyenne : 3,10",
      "Game Changers : 1. Le bracket 3 en autorise 3 au plus.",
    ],
  ] as const)(
    "are given once, in %s",
    async (locale, average, gameChangers) => {
      const asItIs = { averageManaValue: 3.1, gameChangers: 1 };
      answers(
        anAnswer({
          lines: [],
          shortfalls: [],
          openSlots: 0,
          bracket: 3,
          figures: { before: asItIs, after: asItIs, gameChangerLimit: 3 },
        })
      );
      open(locale);

      expect(await screen.findByText(average)).toBeInTheDocument();
      expect(screen.getByText(gameChangers)).toBeInTheDocument();
    }
  );
});

describe("adding a proposed card", () => {
  it("writes it to the main deck and says so", async () => {
    answers(anAnswer());
    const added = acceptsCards();
    open();

    await userEvent.click(
      await screen.findByRole("button", { name: "Add Mind Stone" })
    );

    expect(
      await screen.findByText("Mind Stone added to the deck")
    ).toBeInTheDocument();
    expect(added).toEqual([
      expect.objectContaining({
        scryfallId: STONE_ID,
        zone: "main",
        quantity: 1,
        isGameChanger: true,
      }),
    ]);
    expect(screen.queryByRole("button", { name: "Add Mind Stone" })).toBeNull();
  });

  it("says when it failed, and can be tried again", async () => {
    answers(anAnswer());
    acceptsCards(500);
    open();

    await userEvent.click(
      await screen.findByRole("button", { name: "Add Mind Stone" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mind Stone could not be added. Try again."
    );
    expect(
      screen.getByRole("button", { name: "Add Mind Stone" })
    ).toBeEnabled();
  });
});

describe("when there is no proposal", () => {
  it.each([
    [422, "Only a Commander deck with its commander can be completed."],
    [429, "Too many requests for now. Try again in a minute."],
    [503, "Too many requests for now. Try again in a minute."],
    [500, "The proposal could not be made. Try again."],
  ])("explains a %i", async (status, text) => {
    answers({ error: "no" }, status);
    open();

    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });

  it("asks again on Try again", async () => {
    answers({ error: "no" }, 500);
    open();
    await screen.findByRole("alert");
    answers(anAnswer());

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() =>
      expect(screen.getByText("Mind Stone")).toBeInTheDocument()
    );
  });
});

describe("the average mana value and the Game Changers (I-76 7.4)", () => {
  it("are shown before and after, each figure with its own words", async () => {
    answers(anAnswer({ bracket: 3 }));
    open();

    expect(
      await screen.findByText(
        "Average mana value: 3.10 now → 2.95 with these cards"
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Game Changers: 1 now → 2 with these cards. Bracket 3 allows up to 3."
      )
    ).toBeInTheDocument();
  });

  it("read in French, with a decimal comma", async () => {
    answers(anAnswer({ bracket: 3 }));
    open("fr");

    expect(
      await screen.findByText(
        "Valeur de mana moyenne : 3,10 maintenant → 2,95 avec ces cartes"
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Game Changers : 1 maintenant → 2 avec ces cartes. Le bracket 3 en autorise 3 au plus."
      )
    ).toBeInTheDocument();
  });

  it.each([
    [
      "a deck over the limit",
      3,
      3,
      "Limite dépassée : le bracket 3 en autorise 3 au plus.",
    ],
    [
      "a bracket that allows none",
      2,
      0,
      "Limite dépassée : le bracket 2 n'en autorise aucun.",
    ],
    [
      "a bracket without a limit",
      5,
      null,
      "Le bracket 5 ne fixe pas de limite.",
    ],
  ] as const)(
    "say the limit in French for %s",
    async (_case, bracket, gameChangerLimit, words) => {
      const figures = { averageManaValue: 3, gameChangers: 4 };
      answers(
        anAnswer({
          bracket,
          figures: { before: figures, after: figures, gameChangerLimit },
        })
      );
      open("fr");

      expect(
        await screen.findByText(
          `Game Changers : 4 maintenant → 4 avec ces cartes. ${words}`
        )
      ).toBeInTheDocument();
    }
  );

  it.each([
    ["a bracket that allows none", 2, 0, 0, "Bracket 2 allows none."],
    ["a bracket without a limit", 5, 9, null, "Bracket 5 sets no limit."],
    ["a deck at the limit", 3, 3, 3, "Bracket 3 allows up to 3."],
    [
      "a deck over the limit",
      3,
      4,
      3,
      "Over the limit: Bracket 3 allows up to 3.",
    ],
    [
      "a deck over a limit of none",
      2,
      1,
      0,
      "Over the limit: Bracket 2 allows none.",
    ],
  ] as const)(
    "say the limit in words for %s",
    async (_case, bracket, gameChangers, gameChangerLimit, words) => {
      const figures = { averageManaValue: 3, gameChangers };
      answers(
        anAnswer({
          bracket,
          figures: { before: figures, after: figures, gameChangerLimit },
        })
      );
      open();

      expect(
        await screen.findByText(
          `Game Changers: ${gameChangers} now → ${gameChangers} with these cards. ${words}`
        )
      ).toBeInTheDocument();
      expect(document.body).not.toHaveTextContent(/Infinity|∞|null/);
    }
  );
});

describe("the role meter (I-76 7.1)", () => {
  it("shows each job's count now, with the proposal, and the range aimed at", async () => {
    answers(anAnswer());
    renderWithProviders(<DeckCompletion deckId="deck-1" />);

    const meter = within(
      await screen.findByRole("table", { name: "Jobs of the deck" })
    );
    expect(
      meter
        .getAllByRole("row")
        .map((row) =>
          Array.from(row.querySelectorAll("th, td"), (cell) => cell.textContent)
        )
    ).toEqual([
      ["Job", "Now", "With these cards", "Aimed at"],
      ["Ramp", "3", "4", "9 to 13"],
      ["Card draw", "1", "12", "10 or more"],
    ]);
  });

  it("reads in French", async () => {
    answers(anAnswer());
    renderWithProviders(<DeckCompletion deckId="deck-1" />, { locale: "fr" });

    expect(
      await screen.findByRole("table", { name: "Rôles du deck" })
    ).toBeInTheDocument();
  });
});
