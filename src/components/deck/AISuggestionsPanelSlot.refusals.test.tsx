/**
 * A suggestion the site's own check refuses is shown as refused, with its rule, and cannot be added
 * (I-02 slice 4, requirement 2.2).
 *
 * Sociable: the slot, the panel, the pricing and the deck store are the real ones. MSW stands in
 * for the route that gives the printings; no answer comes from a model or from Scryfall.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  AISuggestionResult,
  CardAlternative,
  CardSuggestion,
} from "@/lib/ai/suggestion-types";
import type { SuggestionEvidence } from "@/lib/ai/suggestion-evidence";
import { useCollectionStore } from "@/lib/collection/store";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { printingRuleWasSaved } from "@/lib/printing/ask-printing-rule";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { AISuggestionsPanelSlot } from "./AISuggestionsPanelSlot";

const DECK_ID = "deck-talrand";
const REFUSED = "Refused by the site’s check";

/** The names whose printing was asked for, one entry per request. */
let priced: unknown[];
setupMsw(
  http.post("/api/printings/resolve", async ({ request }) => {
    priced.push(await request.json());
    return HttpResponse.json({ hasRule: true, printings: [] });
  })
);

function evidenceOf(
  name: string,
  overrides: Partial<SuggestionEvidence> = {}
): SuggestionEvidence {
  return {
    role: "draw",
    synergy: "",
    manaValue: 1,
    curve: null,
    colorIdentity: ["U"],
    colorCompatible: true,
    formatLegality: { format: "commander", legal: true },
    priceUsd: 1,
    verified: true,
    card: { id: `${name} usual`, name },
    ...overrides,
  };
}

const OFF_COLOUR = { colorIdentity: ["R"], colorCompatible: false };
const BANNED: Partial<SuggestionEvidence> = {
  formatLegality: { format: "commander", legal: false },
  legalityProblem: { reason: "banned" },
};
/** Card data Scryfall did not send: with `unknownName`, because no card has the name. */
const NOT_FOUND: Partial<SuggestionEvidence> = {
  verified: false,
  card: undefined,
  manaValue: null,
  priceUsd: null,
  colorIdentity: [],
  colorCompatible: null,
  formatLegality: null,
};

function suggest(
  name: string,
  evidence: Partial<SuggestionEvidence> = {},
  more: Partial<CardSuggestion> = {}
): CardSuggestion {
  return {
    name,
    reason: "Helps the plan.",
    category: "draw",
    priority: "high",
    evidence: evidenceOf(name, evidence),
    ...more,
  };
}

const alternative = (
  name: string,
  evidence: Partial<SuggestionEvidence> = {}
): CardAlternative => ({
  name,
  reason: "Cheaper.",
  dimension: "budget",
  evidence: evidenceOf(name, evidence),
});

const talrand = aDeckCard({
  id: "talrand",
  name: "Talrand, Sky Summoner",
  colorIdentity: ["U"],
});

/** Puts the deck on screen in the store, as the builder does. */
function holdDeck(overrides: Partial<Deck> = {}): void {
  useDeckStore.setState({
    decks: {
      [DECK_ID]: aDeck({ id: DECK_ID, commander: talrand, ...overrides }),
    },
    activeDeckId: DECK_ID,
  });
}

/** The builder around the panel: it hands over the store's cards. */
function Builder({
  answer,
  isLoading = false,
  onAddCard,
}: {
  readonly answer: Partial<AISuggestionResult>;
  readonly isLoading?: boolean;
  readonly onAddCard: (name: string) => void;
}) {
  const cards = useDeckStore(({ decks }) => decks[DECK_ID]?.cards ?? []);
  return (
    <AISuggestionsPanelSlot
      result={{
        suggestions: [],
        removals: [],
        analysis: "",
        provider: "mock",
        ...answer,
      }}
      isLoading={isLoading}
      error={null}
      onAnalyze={vi.fn()}
      onAddCard={onAddCard}
      onRemoveCard={vi.fn()}
      currentCardNames={cards.map(({ name }) => name)}
      currentCards={cards}
    />
  );
}

async function openPanel(
  answer: Partial<AISuggestionResult>,
  locale: TestLocale = "en"
) {
  const added: string[] = [];
  const view = renderWithProviders(
    <Builder answer={answer} onAddCard={(name) => added.push(name)} />,
    { locale }
  );
  await screen.findByRole("heading", { level: 2 });
  await screen.findByText(locale === "fr" ? /propulsé/i : /powered by/i);
  return { added, view };
}

const refusedPart = (name = REFUSED) => screen.getByRole("region", { name });
const addButton = (name: string) =>
  screen.queryByRole("button", { name: `Add ${name}` });

beforeAll(() => import("./PricedSuggestionsPanel"));

beforeEach(() => {
  priced = [];
  printingRuleWasSaved();
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
  holdDeck();
});

describe("a suggestion the site refuses", () => {
  it.each([
    ["Shock", OFF_COLOUR, "Outside commander color identity"],
    ["Ancestral Recall", BANNED, "Banned in Commander"],
    [
      "Goblin Game",
      { formatLegality: { format: "commander", legal: false } },
      "Not legal in Commander",
    ],
    [
      "Tomorrow's Drake",
      {
        formatLegality: { format: "commander", legal: false },
        legalityProblem: { reason: "preview", releasesOn: "2027-02-05" },
      },
      "Preview card: not legal in Commander before its release, on February 5, 2027",
    ],
    [
      "Drake Hatchery",
      { ...NOT_FOUND, unknownName: true },
      "No card has this name",
    ],
  ] as const)(
    "is named with its rule and has no Add button: %s",
    async (name, facts, rule) => {
      await openPanel({ suggestions: [suggest(name, facts)] });

      expect(within(refusedPart()).getByText(name)).toBeInTheDocument();
      expect(within(refusedPart()).getByText(rule)).toBeInTheDocument();
      expect(addButton(name)).toBeNull();
    }
  );

  it("is named with every rule it breaks", async () => {
    await openPanel({
      suggestions: [suggest("Wheel", { ...OFF_COLOUR, ...BANNED })],
    });

    expect(
      within(refusedPart()).getByText(
        "Outside commander color identity · Banned in Commander"
      )
    ).toBeInTheDocument();
  });

  it("comes after the cards that can be added, and is counted apart", async () => {
    await openPanel({
      suggestions: [suggest("Shock", OFF_COLOUR), suggest("Opt")],
    });

    const add = screen.getByRole("button", { name: "Add Opt" });
    expect(
      add.compareDocumentPosition(refusedPart()) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "AI Suggestions +1 · 1 refused" })
    ).toBeInTheDocument();
  });

  it("stays in sight whatever priority the player keeps", async () => {
    await openPanel({
      suggestions: [
        suggest("Shock", OFF_COLOUR, { priority: "low" }),
        suggest("Opt"),
      ],
    });

    await userEvent.click(screen.getByRole("button", { name: "High" }));

    expect(within(refusedPart()).getByText("Shock")).toBeInTheDocument();
  });

  it("costs no request for its printing or its price", async () => {
    holdDeck({ cards: [aDeckCard({ name: "Ponder" })] });
    await openPanel({
      suggestions: [
        suggest("Shock", OFF_COLOUR),
        suggest("Ponder"),
        suggest("Opt", {}, { alternatives: [alternative("Bolt", OFF_COLOUR)] }),
      ],
    });

    await waitFor(() =>
      expect(priced).toEqual([{ deckId: DECK_ID, names: ["Opt"] }])
    );
  });

  it("can offer alternatives that are fine, which the change then holds", async () => {
    const { added } = await openPanel({
      suggestions: [
        suggest("Shock", OFF_COLOUR, { alternatives: [alternative("Opt")] }),
      ],
    });

    await userEvent.click(
      within(refusedPart()).getByRole("button", {
        name: "Add Opt",
        hidden: true,
      })
    );
    expect(screen.queryByText(/^None of the suggested/)).toBeNull();
    // The deck gains one card, from none.
    expect(
      within(
        screen.getByRole("region", { name: "Before and after" })
      ).getByText("1")
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Apply changes" })
    );

    expect(added).toEqual(["Opt"]);
  });

  it("is told as an alternative, with its rule, beside a good suggestion", async () => {
    await openPanel({
      suggestions: [
        suggest(
          "Opt",
          {},
          {
            alternatives: [
              alternative("Bolt", OFF_COLOUR),
              alternative("Ponder"),
            ],
          }
        ),
      ],
    });

    expect(screen.queryByRole("region", { name: REFUSED })).toBeNull();
    expect(screen.getByText("2 alternatives · 1 refused")).toBeInTheDocument();
    expect(
      screen.getByText("Refused: Outside commander color identity")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Cannot add Bolt/, hidden: true })
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Add Ponder", hidden: true })
    ).toBeEnabled();
  });

  it("leaves nothing to add when every suggestion is refused, and says so", async () => {
    await openPanel({
      suggestions: [
        suggest("Shock", OFF_COLOUR),
        suggest("Ancestral Recall", BANNED),
      ],
    });

    expect(
      screen.getByText("None of the suggested cards can be added to this deck.")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "AI Suggestions 2 refused" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Cards to Add")).toBeNull();
    expect(priced).toEqual([]);
  });

  it("does not say that none can be added while the answer is still arriving", async () => {
    renderWithProviders(
      <Builder
        answer={{ suggestions: [suggest("Shock", OFF_COLOUR)] }}
        isLoading
        onAddCard={vi.fn()}
      />
    );

    expect(
      await screen.findByRole("region", { name: REFUSED })
    ).toBeInTheDocument();
    expect(screen.queryByText(/^None of the suggested/)).toBeNull();
  });

  it("reads in French", async () => {
    await openPanel(
      {
        suggestions: [
          suggest("Shock", OFF_COLOUR),
          suggest("Drake Hatchery", { ...NOT_FOUND, unknownName: true }),
        ],
      },
      "fr"
    );

    const refused = refusedPart("Refusées par la vérification du site");
    expect(
      within(refused).getByText("Hors identité couleur du commandant")
    ).toBeInTheDocument();
    expect(
      within(refused).getByText("Aucune carte ne porte ce nom")
    ).toBeInTheDocument();
  });
});

describe("a name no card has", () => {
  it("is quoted as plain text, never as a link or markup", async () => {
    const written =
      '<a href="https://evil.example">Sol Ring</a> **free** javascript:alert(1)';
    await openPanel({
      suggestions: [suggest(written, { ...NOT_FOUND, unknownName: true })],
    });

    expect(within(refusedPart()).getByText(written)).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("is cut when it is long", async () => {
    await openPanel({
      suggestions: [
        suggest("x".repeat(500), { ...NOT_FOUND, unknownName: true }),
      ],
    });

    expect(
      within(refusedPart()).getByText(`${"x".repeat(80)}…`)
    ).toBeInTheDocument();
  });
});

describe("a card that could not be checked", () => {
  it("is not refused: the player reads that it was not checked", async () => {
    await openPanel({ suggestions: [suggest("Opt", NOT_FOUND)] });

    expect(screen.queryByRole("region", { name: REFUSED })).toBeNull();
    expect(
      screen.getByText("This card could not be checked")
    ).toBeInTheDocument();
    expect(addButton("Opt")).toBeEnabled();
  });
});

describe("a deck that changes after the answer", () => {
  it("refuses a suggestion once the deck holds it, and takes it out of the change", async () => {
    const { added } = await openPanel({
      suggestions: [suggest("Opt"), suggest("Ponder")],
    });
    await userEvent.click(screen.getByRole("button", { name: "Add Opt" }));
    await userEvent.click(screen.getByRole("button", { name: "Add Ponder" }));

    act(() => holdDeck({ cards: [aDeckCard({ name: "Opt" })] }));

    expect(
      within(refusedPart()).getByText(
        "Already in the deck, which can hold 1 copy"
      )
    ).toBeInTheDocument();
    expect(addButton("Opt")).toBeNull();
    expect(screen.getByText(/Change preview/)).toHaveTextContent(
      "Cards to Add +1"
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Apply changes" })
    );
    expect(added).toEqual(["Ponder"]);
    // The deck changed; the printings did not, so nothing more is asked.
    expect(priced).toHaveLength(1);
  });

  it("offers it again once the card has left the deck", async () => {
    holdDeck({ cards: [aDeckCard({ name: "Opt" })] });
    await openPanel({ suggestions: [suggest("Opt")] });
    expect(addButton("Opt")).toBeNull();

    act(() => holdDeck());

    expect(addButton("Opt")).toBeEnabled();
  });

  it("refuses the card that has become the commander", async () => {
    await openPanel({ suggestions: [suggest("Talrand, Sky Summoner")] });

    expect(
      within(refusedPart()).getByText("Already in the command zone")
    ).toBeInTheDocument();
  });

  it("offers a red card once the commander is red, and says that it fits", async () => {
    await openPanel({ suggestions: [suggest("Shock", OFF_COLOUR)] });

    act(() =>
      holdDeck({
        commander: aDeckCard({ name: "Krenko", colorIdentity: ["R"] }),
      })
    );

    expect(addButton("Shock")).toBeEnabled();
    expect(screen.getByText("R · compatible")).toBeInTheDocument();
  });

  it("judges no colours without a commander", async () => {
    holdDeck({ commander: null });
    await openPanel({ suggestions: [suggest("Shock", OFF_COLOUR)] });

    expect(addButton("Shock")).toBeEnabled();
    expect(screen.queryByText(/outside color identity/)).toBeNull();
  });
});

describe("a card the deck may hold again", () => {
  it("is added beside the copies the deck holds", async () => {
    holdDeck({
      cards: [
        aDeckCard({
          name: "Island",
          typeLine: "Basic Land — Island",
          quantity: 9,
        }),
      ],
    });
    const { added } = await openPanel({ suggestions: [suggest("Island")] });

    await userEvent.click(screen.getByRole("button", { name: "Add Island" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Apply changes" })
    );

    expect(added).toEqual(["Island"]);
  });
});

describe("entries that could not be read", () => {
  it("are counted for the player", async () => {
    await openPanel({ suggestions: [suggest("Opt")], unreadable: 2 });

    expect(
      screen.getByText("2 suggestions could not be read and are not shown.")
    ).toBeInTheDocument();
  });

  it("are not mentioned when there are none", async () => {
    await openPanel({ suggestions: [suggest("Opt")] });

    expect(screen.queryByText(/could not be read/)).toBeNull();
  });
});
