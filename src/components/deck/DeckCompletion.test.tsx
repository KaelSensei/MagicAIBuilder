/**
 * The page that completes a deck from the collection (I-76 slice 8, first part). The two routes and
 * Scryfall are served by MSW.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { CompletionAnswer } from "@/lib/deck/completion-answer";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { noPrintingRule } from "@/test/no-printing-rule";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckCompletion } from "./DeckCompletion";

// No proposal of an earlier visit is left to take back.
const server = setupMsw(
  http.get("*/api/decks/deck-1/change-sets", () =>
    HttpResponse.json({ newest: null })
  ),
  noPrintingRule
);
const STONE_ID = "00000000-0000-4000-8000-000000000001";

function anAnswer(overrides: Partial<CompletionAnswer> = {}): CompletionAnswer {
  return {
    deckName: "Talrand",
    deckVersion: 1,
    deck: aDeck(),
    alternativeCards: [],
    ruleVersion: 1,
    bracket: 2,
    openSlots: 20,
    landSlots: 6,
    basicLands: {
      split: "bySourceTargets",
      basics: [
        {
          colour: "U",
          name: "Island",
          count: 6,
          basis: "target",
          target: 30,
          sources: 24,
          turnOneOnly: false,
        },
      ],
    },
    slotsLeft: 13,
    ownedCopies: [],
    ownedCards: 40,
    ownedCardsRead: 40,
    lines: [
      {
        scryfallId: STONE_ID,
        name: "Mind Stone",
        typeLine: "Artifact",
        manaValue: 2,
        availability: "ownedMayBeInAnotherDeck",
        job: "ramp",
        jobs: [],
        row: aDeckCard({ id: STONE_ID, name: "Mind Stone" }),
        alternatives: [],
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
    drops: { shown: [], total: 0 },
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
        drops: {
          shown: [
            {
              scryfallId: "consultation",
              name: "Demonic Consultation",
              reason: { rule: "twoCardCombo", with: "Thassa's Oracle" },
            },
          ],
          total: 1,
        },
      })
    );
    open();

    expect(
      await screen.findByText(
        "1 card you own was left out because it makes a two-card infinite combo. The list at the end of this page names it."
      )
    ).toBeVisible();
    expect(screen.getAllByText(/Demonic Consultation/)).toHaveLength(1);
    expect(
      screen.getByText(
        "Demonic Consultation not proposed: two-card infinite combo with Thassa's Oracle, none at Bracket 2"
      )
    ).toBeInTheDocument();
  });

  describe("the owned cards a rule kept out (4.6)", () => {
    /** The list an entry is in: it has no name of its own, the line that opens it says what it is. */
    const listHolding = (entry: string): HTMLElement => {
      const list = screen.getByText(entry).closest("ul");
      if (list === null) throw new Error(`"${entry}" is in no list`);
      return list;
    };
    const shown: CompletionAnswer["drops"]["shown"] = [
      {
        scryfallId: "rift",
        name: "Cyclonic Rift",
        reason: { rule: "gameChangerLimit", limit: 0 },
      },
      {
        scryfallId: "vault",
        name: "Mana Vault",
        reason: { rule: "permanentFastManaLimit", limit: 0 },
      },
      {
        scryfallId: "warp",
        name: "Time Warp",
        reason: { rule: "extraTurns" },
      },
      {
        scryfallId: "geddon",
        name: "Armageddon",
        reason: { rule: "massLandDenial" },
      },
      {
        scryfallId: "stone",
        name: "Worn Powerstone",
        reason: { rule: "companion" },
      },
    ];

    it.each<[TestLocale, string, readonly string[]]>([
      [
        "en",
        "Cards you own that a rule kept out (5)",
        [
          "Cyclonic Rift not proposed: Game Changer, limit 0 at Bracket 2",
          "Mana Vault not proposed: Permanent Fast Mana, limit 0 at Bracket 2",
          "Time Warp not proposed: extra turn; out of caution, we propose none at Bracket 2",
          "Armageddon not proposed: mass land denial, none at Bracket 2",
          "Worn Powerstone not proposed: it breaks your companion's condition",
        ],
      ],
      [
        "fr",
        "Cartes que vous possédez et qu'une règle a écartées (5)",
        [
          "Cyclonic Rift non proposée : Game Changer, limite de 0 au bracket 2",
          "Mana Vault non proposée : mana rapide permanent, limite de 0 au bracket 2",
          "Time Warp non proposée : tour supplémentaire ; par prudence, nous n'en proposons aucune au bracket 2",
          "Armageddon non proposée : destruction massive de terrains, aucune au bracket 2",
          "Worn Powerstone non proposée : elle enfreint la condition de votre compagnon",
        ],
      ],
    ])(
      "lists them in %s, closed until the player opens it",
      async (locale, title, sentences) => {
        answers(anAnswer({ drops: { shown, total: 5 } }));
        open(locale);

        const summary = await screen.findByText(title);
        const [first] = sentences;
        expect(screen.getByText(first ?? "")).not.toBeVisible();

        await userEvent.click(summary);

        const list = within(listHolding(first ?? ""));
        expect(
          list.getAllByRole("listitem").map(({ textContent }) => textContent)
        ).toEqual(sentences);
        expect(list.queryByRole("button")).toBeNull();
      }
    );

    it.each<[TestLocale, number, string, string]>([
      ["en", 6, "Cards you own that a rule kept out (6)", "and 1 more card"],
      [
        "en",
        47,
        "Cards you own that a rule kept out (47)",
        "and 42 more cards",
      ],
      [
        "fr",
        47,
        "Cartes que vous possédez et qu'une règle a écartées (47)",
        "et 42 autres cartes",
      ],
    ])(
      "says in %s that %i were kept out when it names only five",
      async (locale, total, title, rest) => {
        answers(anAnswer({ drops: { shown, total } }));
        open(locale);

        await userEvent.click(await screen.findByText(title));

        expect(
          within(listHolding(rest)).getAllByRole("listitem").at(-1)
        ).toHaveTextContent(rest);
      }
    );

    it("does not say that no owned card fits when a rule kept them all out", async () => {
      answers(anAnswer({ lines: [], drops: { shown, total: 5 } }));
      open();

      expect(
        await screen.findByText(
          "A rule keeps out the cards you own that would do what this deck lacks. The list at the end of this page gives the reasons."
        )
      ).toBeInTheDocument();
      expect(screen.queryByText(/No card you own fills/)).toBeNull();
    });

    it.each<[TestLocale, string]>([
      [
        "en",
        "Ramp: 5 missing. A rule keeps out the other cards you own that do this job.",
      ],
      [
        "fr",
        "Accélération de mana : il en manque 5. Une règle écarte les autres cartes que vous possédez et qui font ce travail.",
      ],
    ])(
      "says in %s that a job stays short because of a rule",
      async (locale, sentence) => {
        answers(
          anAnswer({
            drops: { shown, total: 5 },
            shortfalls: [{ role: "ramp", missing: 5, because: "keptOut" }],
          })
        );
        open(locale);

        expect(await screen.findByText(sentence)).toBeInTheDocument();
      }
    );

    it("shows nothing when no rule kept a card out", async () => {
      answers(anAnswer());
      open();

      await screen.findByRole("heading", { level: 1 });
      expect(screen.queryByText(/a rule kept out/)).toBeNull();
    });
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
  // "All its cards" stood under "Cards you own: 32 of 100": the deck was full,
  // the player's binder was not.
  it.each([
    ["en", "This deck already holds 101 cards: there is no slot to fill."],
    [
      "fr",
      "Ce deck compte déjà 101 cartes : il n’y a plus de place à remplir.",
    ],
  ] as const)(
    "says how many cards a full deck holds, not that they are all owned (%s)",
    async (locale, text) => {
      answers(
        anAnswer({
          lines: [],
          shortfalls: [],
          openSlots: 0,
          deck: aDeck({
            commander: aDeckCard({ id: "talrand" }),
            cards: [
              aDeckCard({ id: "island", quantity: 100 }),
              aDeckCard({ id: "aside", quantity: 5, zone: "sideboard" }),
            ],
          }),
        })
      );
      open(locale);

      expect(await screen.findByText(text)).toBeInTheDocument();
    }
  );

  it.each([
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

describe("the basic lands that fill the land slots (I-76 6.2)", () => {
  const ISLAND_ID = "00000000-0000-4000-8000-000000000002";
  const fiveColours: CompletionAnswer["basicLands"] = {
    split: "bySourceTargets",
    basics: [
      {
        colour: "W",
        name: "Plains",
        count: 2,
        basis: "target",
        target: 19,
        sources: 12,
        turnOneOnly: true,
      },
      {
        colour: "U",
        name: "Island",
        count: 1,
        basis: "target",
        target: 28,
        sources: 9,
        turnOneOnly: false,
      },
      {
        colour: "B",
        name: "Swamp",
        count: 0,
        basis: "target",
        target: 14,
        sources: 15,
        turnOneOnly: false,
      },
      {
        colour: "R",
        name: "Mountain",
        count: 3,
        basis: "estimate",
        target: null,
        sources: 0,
        turnOneOnly: false,
      },
      {
        colour: "G",
        name: "Forest",
        count: 0,
        basis: "notAsked",
        target: null,
        sources: 0,
        turnOneOnly: false,
      },
    ],
  };

  /** Serves the Island and the deck's writes, an add once `held` settles, and keeps what was sent. */
  function acceptsIslands({
    add = 201,
    remove = 200,
    held = Promise.resolve(),
  } = {}) {
    const sent: unknown[] = [];
    server.use(
      http.get("https://api.scryfall.com/cards/named", ({ request }) => {
        const name = new URL(request.url).searchParams.get("exact") ?? "";
        return HttpResponse.json(
          aScryfallCard({
            id: ISLAND_ID,
            name,
            type_line: "Basic Land — Island",
          })
        );
      }),
      http.post("*/api/decks/deck-1/cards", async ({ request }) => {
        sent.push(await request.json());
        await held;
        return HttpResponse.json({ id: "row-7", version: 2 }, { status: add });
      }),
      http.delete("*/api/decks/deck-1/cards/:rowId", ({ params }) => {
        sent.push({ removed: params.rowId });
        return HttpResponse.json({ version: 3 }, { status: remove });
      })
    );
    return sent;
  }

  const buttonNamed = (name: string) => screen.findByRole("button", { name });

  it.each([
    [
      "en",
      "Basic lands to fill them: Plains ×2, Island ×1, Mountain ×3.",
      /assumed to own these basic lands/,
      "Basic lands",
      [
        "White: 19 turn-1 sources aimed at, 12 now → 14 with these lands.",
        "Blue: 28 sources aimed at, 9 now → 10 with this land.",
        "Black: 14 sources aimed at, 15 now.",
        "Red: its share is an estimate. Only costs with no exact target ask for it: X, hybrid or Phyrexian mana, or five symbols or more.",
        "Green: no card asks for it, so no basic land.",
      ],
    ],
    [
      "fr",
      "Terrains de base pour les remplir : Plains ×2, Island ×1, Mountain ×3.",
      /On suppose que vous avez ces terrains de base/,
      "Terrains de base",
      [
        "Blanc : 19 sources visées au tour 1, 12 maintenant → 14 avec ces terrains.",
        "Bleu : 28 sources visées, 9 maintenant → 10 avec ce terrain.",
        "Noir : 14 sources visées, 15 maintenant.",
        "Rouge : sa part est une estimation. Seuls des coûts sans cible exacte la demandent : X, mana hybride ou phyrexian, ou cinq symboles et plus.",
        "Vert : aucune carte ne la demande, donc pas de terrain de base.",
      ],
    ],
  ] as const)(
    "are named with each colour's reason, in %s",
    async (locale, line, assumed, listName, reasons) => {
      answers(anAnswer({ basicLands: fiveColours }));
      open(locale);

      expect(await screen.findByText(line)).toBeInTheDocument();
      expect(screen.getByText(assumed)).toBeInTheDocument();
      const list = within(screen.getByRole("list", { name: listName }));
      for (const reason of reasons) {
        expect(list.getByText(reason)).toBeInTheDocument();
      }
      expect(list.getAllByRole("button")).toHaveLength(3);
    }
  );

  it.each([
    [
      "en",
      "evenly",
      "Plains",
      /Only the command zone asks for a colour so far, so the basic lands even out/,
    ],
    [
      "fr",
      "evenly",
      "Plains",
      /Seule la zone de commandement demande une couleur pour l'instant/,
    ],
    ["en", "colourless", "Wastes", /no colour, so its basic lands are Wastes/],
    ["fr", "colourless", "Wastes", /n'a pas de couleur : ses terrains de base/],
  ] as const)(
    "say in %s why they are split %s, with no figure",
    async (locale, split, name, words) => {
      answers(
        anAnswer({ basicLands: { split, basics: [{ name, count: 6 }] } })
      );
      open(locale);

      expect(await screen.findByText(words)).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: new RegExp(`${name} ×6`) })
      ).toBeEnabled();
      expect(screen.queryByText(/sources (aimed at|visées)/)).toBeNull();
    }
  );

  it("are not shown when no slot is kept for lands", async () => {
    answers(anAnswer({ landSlots: 0 }));
    open();

    expect(await screen.findByText(/13 slots are left/)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Basic lands" })).toBeNull();
  });

  it.each([
    [
      "en",
      "Add Island ×6",
      "Island ×6 added to the deck",
      "Undo: Island ×6",
      "Island ×6 taken back out of the deck",
    ],
    [
      "fr",
      "Ajouter Island ×6",
      "Island ×6 : dans le deck",
      "Annuler l'ajout : Island ×6",
      "Island ×6 : retirés du deck",
    ],
  ] as const)(
    "are written only on the button, all at once, and can be taken back, in %s",
    async (locale, add, added, undo, undone) => {
      answers(anAnswer());
      const sent = acceptsIslands();
      open(locale);
      const addButton = await buttonNamed(add);
      expect(sent).toEqual([]);

      await userEvent.click(addButton);

      expect(await screen.findByText(added)).toBeInTheDocument();
      expect(sent).toEqual([
        expect.objectContaining({
          scryfallId: ISLAND_ID,
          name: "Island",
          zone: "main",
          quantity: 6,
        }),
      ]);

      await userEvent.click(await buttonNamed(undo));

      expect(await buttonNamed(add)).toBeEnabled();
      expect(sent.at(-1)).toEqual({ removed: "row-7" });
      expect(screen.getByText(undone)).toBeInTheDocument();
      expect(screen.queryByText(added)).toBeNull();
    }
  );

  it("say when the add failed, and can be tried again", async () => {
    answers(anAnswer());
    acceptsIslands({ add: 500 });
    open();

    await userEvent.click(await buttonNamed("Add Island ×6"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Island ×6 could not be added. Try again."
    );
    expect(await buttonNamed("Add Island ×6")).toBeEnabled();
  });

  it("count as taken back when the row is already gone", async () => {
    answers(anAnswer());
    acceptsIslands({ remove: 404 });
    open();

    await userEvent.click(await buttonNamed("Add Island ×6"));
    await userEvent.click(await buttonNamed("Undo: Island ×6"));

    expect(await buttonNamed("Add Island ×6")).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("are written once by a double click, on a button that stays focusable meanwhile", async () => {
    answers(anAnswer());
    const saved = Promise.withResolvers<void>();
    const sent = acceptsIslands({ held: saved.promise });
    open();
    const button = await buttonNamed("Add Island ×6");

    await userEvent.dblClick(button);

    // A browser takes the focus away from a button that becomes disabled.
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toBeEnabled();
    saved.resolve();
    expect(await buttonNamed("Undo: Island ×6")).toBe(button);
    expect(button).toHaveAttribute("aria-disabled", "false");
    expect(sent).toHaveLength(1);
  });

  it("say when the undo failed, and stay in the deck", async () => {
    answers(anAnswer());
    acceptsIslands({ remove: 500 });
    open();

    await userEvent.click(await buttonNamed("Add Island ×6"));
    await userEvent.click(await buttonNamed("Undo: Island ×6"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Island ×6 could not be taken back. Try again, or open the deck."
    );
    expect(await buttonNamed("Undo: Island ×6")).toBeEnabled();
  });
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
