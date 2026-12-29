/**
 * The price of an AI suggestion is that of the printing adding the card gives (I-57 slice 7,
 * requirement 3.4), and the limit per card is checked against that price.
 *
 * Sociable: the slot, the panel, the rule's client, the collection and deck stores and Scryfall's
 * client are the real ones. MSW stands in for the rule's route, whose own test pins that the deck's
 * rule wins over the player's and a pin over both, and for Scryfall.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CardSuggestion } from "@/hooks/useAISuggestions";
import { useKeepDeckPrintingRules } from "@/hooks/useDeckPrintingRules";
import { usePrintingPin } from "@/hooks/usePrintingPin";
import { useCollectionStore } from "@/lib/collection/store";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { printingRuleWasSaved } from "@/lib/printing/ask-printing-rule";
import type { PrintingSource } from "@/lib/printing/printing-source";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { SCRYFALL_COLLECTION_URL } from "@/test/ai-route-msw";
import { aCollectionCard } from "@/test/builders/collection";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { AISuggestionsPanelSlot } from "./AISuggestionsPanelSlot";

const RESOLVE = "/api/printings/resolve";
const DECK_ID = "deck-talrand";

/** What the rule's route was asked, and which ids Scryfall was. */
let asked: unknown[];
let idsRead: unknown[];
let printingsHeld: readonly ScryfallCard[];

const server = setupMsw(
  http.post(SCRYFALL_COLLECTION_URL, async ({ request }) => {
    idsRead.push(await request.json());
    return HttpResponse.json({
      object: "list",
      not_found: [],
      data: printingsHeld,
    });
  })
);

/** What the player's rule gives, by card name: a price and why. */
function ruleGives(
  printings: Readonly<Record<string, readonly [number | null, PrintingSource]>>,
  hasRule = true
): void {
  server.use(
    http.post(RESOLVE, async ({ request }) => {
      asked.push(await request.json());
      return HttpResponse.json({
        hasRule,
        printings: Object.entries(printings).map(([name, [price, why]]) => ({
          name,
          columns: {
            scryfallId: `${name} chosen`,
            imageUri: "",
            artCropUri: "",
            price,
            printingSource: why,
          },
        })),
      });
    })
  );
}

/** Evidence as the route sends it: `price` is that of the card's usual printing. */
const evidenceOf = (name: string, priceUsd: number | null) => ({
  role: "ramp",
  synergy: "",
  manaValue: 2,
  curve: null,
  colorIdentity: [],
  colorCompatible: true,
  formatLegality: { format: "commander", legal: true } as const,
  priceUsd,
  verified: true,
  card: { id: `${name} usual`, name },
});

const suggestionOf = (
  name: string,
  priceUsd: number | null
): CardSuggestion => ({
  name,
  reason: "Helps the plan.",
  category: "ramp",
  priority: "high",
  evidence: evidenceOf(name, priceUsd),
});

interface Opening {
  readonly suggestions?: readonly CardSuggestion[];
  readonly limit?: number | null;
  readonly isLoading?: boolean;
  readonly locale?: TestLocale;
}

function panelOf({
  suggestions = [suggestionOf("Sol Ring", 4)],
  limit = 50,
  isLoading = false,
}: Opening) {
  return (
    <AISuggestionsPanelSlot
      result={{
        suggestions: [...suggestions],
        removals: [],
        analysis: "",
        provider: "mock",
      }}
      isLoading={isLoading}
      error={null}
      onAnalyze={vi.fn()}
      onAddCard={vi.fn()}
      onRemoveCard={vi.fn()}
      budgetPerCard={limit}
      onBudgetPerCardChange={vi.fn()}
    />
  );
}

function openPanel(opening: Opening = {}) {
  return renderWithProviders(panelOf(opening), {
    locale: opening.locale ?? "en",
  });
}

/** Puts printings in the player's collection. */
function owns(...rows: readonly (readonly [id: string, name: string])[]): void {
  useCollectionStore.setState({
    collectionCards: Object.fromEntries(
      rows.map(([scryfallId, name]) => [
        scryfallId,
        aCollectionCard({ id: scryfallId, scryfallId, name, quantity: 1 }),
      ])
    ),
  });
}

const RULE_PICKS = "The price of the printing your rule picks";

// The panel's own chunk, compiled here at its first import, outlasts the wait of one query.
beforeAll(() => import("./PricedSuggestionsPanel"));

beforeEach(() => {
  asked = [];
  idsRead = [];
  printingsHeld = [];
  printingRuleWasSaved();
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
  useDeckStore.setState({
    decks: { [DECK_ID]: aDeck({ id: DECK_ID }) },
    activeDeckId: DECK_ID,
  });
});

describe("the price of an AI suggestion", () => {
  it("is that of the printing the rule picks, over the limit its usual printing met", async () => {
    ruleGives({ "Sol Ring": [80, "rule"] });
    openPanel();

    expect(await screen.findByText("$80.00")).toBeInTheDocument();
    expect(screen.getByText(RULE_PICKS)).toBeInTheDocument();
    expect(screen.getByText("Over your limit of $50.00")).toBeInTheDocument();
    expect(screen.queryByText("$4.00")).toBeNull();
  });

  it("is within the limit when the rule picks a cheaper printing than the usual one", async () => {
    ruleGives({ "Sol Ring": [4, "rule"] });
    openPanel({ suggestions: [suggestionOf("Sol Ring", 80)] });

    expect(await screen.findByText(RULE_PICKS)).toBeInTheDocument();
    expect(screen.getByText("$4.00")).toBeInTheDocument();
    expect(screen.queryByText(/limit of/)).toBeNull();
  });

  it("is unknown, never free, when the printing chosen has none", async () => {
    ruleGives({ "Sol Ring": [null, "rule"] });
    openPanel();

    expect(
      await screen.findByText(
        "No known price, so your limit of $50.00 could not be checked"
      )
    ).toBeInTheDocument();
    expect(screen.queryByText("$4.00")).toBeNull();
  });

  it.each([
    ["pin", "The price of the printing you pinned"],
    ["owned", "The price of a printing you own"],
    [
      "fallback",
      "Your rule leaves out every printing: the price of the best one left",
    ],
  ] as const)("says why the printing is chosen: %s", async (why, said) => {
    ruleGives({ "Sol Ring": [6, why] });
    openPanel();

    expect(await screen.findByText(said)).toBeInTheDocument();
    expect(screen.getByText("$6.00")).toBeInTheDocument();
  });

  it("stays the usual one, without a word on the printing, for a player without a rule", async () => {
    ruleGives({}, false);
    openPanel({ suggestions: [suggestionOf("Sol Ring", 60)] });

    expect(
      await screen.findByText("Over your limit of $50.00")
    ).toBeInTheDocument();
    expect(screen.getByText("$60.00")).toBeInTheDocument();
    expect(screen.queryByText(/^The price of/)).toBeNull();
    expect(idsRead).toEqual([]);
  });

  it.each([
    ["no rule", false],
    ["a rule that could not decide the card", true],
  ])("is that of the printing owned, with %s", async (_what, hasRule) => {
    ruleGives({}, hasRule);
    owns(["ring-lea", "Sol Ring"], ["signet-eld", "Arcane Signet"]);
    printingsHeld = [
      aScryfallCard({
        id: "ring-lea",
        name: "Sol Ring",
        prices: { usd: "70" },
      }),
      aScryfallCard({
        id: "signet-eld",
        name: "Arcane Signet",
        prices: { usd: "3" },
      }),
    ];
    openPanel({
      suggestions: [
        suggestionOf("Sol Ring", 4),
        suggestionOf("Arcane Signet", 1),
      ],
    });

    expect(await screen.findByText("$70.00")).toBeInTheDocument();
    expect(screen.getByText("$3.00")).toBeInTheDocument();
    expect(screen.getAllByText("The price of a printing you own")).toHaveLength(
      2
    );
    expect(idsRead).toEqual([
      { identifiers: [{ id: "ring-lea" }, { id: "signet-eld" }] },
    ]);
  });

  it("says that the usual printing is one the player owns", async () => {
    ruleGives({}, false);
    owns(["Sol Ring usual", "Sol Ring"]);
    openPanel();

    expect(
      await screen.findByText("The price of a printing you own")
    ).toBeInTheDocument();
    expect(screen.getByText("$4.00")).toBeInTheDocument();
    expect(idsRead).toEqual([]);
  });

  it("stays the usual one when neither the rule nor Scryfall answers", async () => {
    server.use(
      http.post(RESOLVE, () => new HttpResponse(null, { status: 502 })),
      http.post(
        SCRYFALL_COLLECTION_URL,
        () => new HttpResponse(null, { status: 404 })
      )
    );
    owns(["ring-lea", "Sol Ring"]);
    openPanel({ suggestions: [suggestionOf("Sol Ring", 60)] });

    expect(
      await screen.findByText("Over your limit of $50.00")
    ).toBeInTheDocument();
    expect(screen.getByText("$60.00")).toBeInTheDocument();
  });

  it("asks once for every card found, alternatives included, and never for a name no card has", async () => {
    ruleGives({ Fellwar: [2, "rule"], "Sol Ring": [5, "rule"] });
    openPanel({
      suggestions: [
        {
          ...suggestionOf("sol ring", 4),
          evidence: evidenceOf("Sol Ring", 4),
          alternatives: [
            {
              name: "Fellwar",
              reason: "Cheaper.",
              dimension: "budget",
              evidence: evidenceOf("Fellwar", 1),
            },
          ],
        },
        {
          ...suggestionOf("Talrand's Invocation", null),
          evidence: {
            ...evidenceOf("Talrand's Invocation", null),
            card: undefined,
            verified: false,
          },
        },
      ],
    });

    expect(await screen.findByText("$5.00")).toBeInTheDocument();
    expect(screen.getByText("$2.00")).toBeInTheDocument();
    expect(asked).toEqual([
      { deckId: DECK_ID, names: ["Sol Ring", "Fellwar"] },
    ]);
    // Nothing is known of the invented card: its price is no reason to doubt the limit.
    expect(screen.queryByText(/limit of/)).toBeNull();
  });

  it("counts in the change's preview", async () => {
    ruleGives({ "Sol Ring": [80, "rule"] });
    openPanel();
    await screen.findByText(RULE_PICKS);

    await userEvent.click(screen.getByRole("button", { name: "Add Sol Ring" }));

    expect(
      within(
        screen.getByRole("region", { name: "Before and after" })
      ).getByText("$80.00")
    ).toBeInTheDocument();
  });

  it("is read again once the deck follows another rule", async () => {
    ruleGives({ "Sol Ring": [80, "rule"] });
    let save: (() => Promise<void>) | undefined;
    function SavesRule() {
      const keep = useKeepDeckPrintingRules(DECK_ID);
      save = () => keep({ deck: null, account: null });
      return null;
    }
    renderWithProviders(
      <>
        <SavesRule />
        {panelOf({})}
      </>
    );
    await screen.findByText("$80.00");

    ruleGives({ "Sol Ring": [7, "rule"] });
    await save?.();

    expect(await screen.findByText("$7.00")).toBeInTheDocument();
  });

  it.each([
    ["pinned", false],
    ["no longer pinned", true],
  ])("is read again once a printing is %s", async (_what, isPinned) => {
    ruleGives({ "Sol Ring": [80, "rule"] });
    const columns = {
      scryfallId: "ring-lea",
      imageUri: "",
      artCropUri: "",
      price: 7,
      printingSource: "pin",
    };
    server.use(
      http.put("/api/user/printing-pins/:id", () =>
        HttpResponse.json({ columns })
      ),
      http.delete(
        "/api/user/printing-pins/:id",
        () => new HttpResponse(null, { status: 204 })
      )
    );
    let press: (() => void) | undefined;
    function PinsSolRing() {
      const { toggle } = usePrintingPin({
        cardName: "Sol Ring",
        isForDeck: true,
      });
      press = () => toggle?.(aScryfallCard({ id: "ring-lea" }), isPinned);
      return null;
    }
    renderWithProviders(
      <>
        <PinsSolRing />
        {panelOf({})}
      </>
    );
    await screen.findByText("$80.00");

    ruleGives({ "Sol Ring": [7, isPinned ? "rule" : "pin"] });
    act(() => press?.());

    expect(await screen.findByText("$7.00")).toBeInTheDocument();
  });

  it("says nothing of a limit the player did not set", async () => {
    ruleGives({ "Sol Ring": [80, "rule"] });
    openPanel({ limit: null });

    expect(await screen.findByText(RULE_PICKS)).toBeInTheDocument();
    expect(screen.queryByText(/limit of/)).toBeNull();
  });

  it("is asked for once the answer is complete, not at each suggestion", async () => {
    ruleGives({ "Sol Ring": [80, "rule"] });
    const { rerender } = openPanel({
      isLoading: true,
      suggestions: [suggestionOf("Arcane Signet", 1)],
    });
    await screen.findByText("AI Suggestions");
    expect(asked).toEqual([]);

    rerender(panelOf({ isLoading: false }));

    await waitFor(() =>
      expect(asked).toEqual([{ deckId: DECK_ID, names: ["Sol Ring"] }])
    );
  });

  it("asks nothing before the first answer", async () => {
    ruleGives({ "Sol Ring": [80, "rule"] });
    renderWithProviders(
      <AISuggestionsPanelSlot
        result={null}
        isLoading={false}
        error={null}
        onAnalyze={vi.fn()}
        onAddCard={vi.fn()}
        onRemoveCard={vi.fn()}
      />
    );

    expect(
      await screen.findByRole("button", { name: "Analyze Deck" })
    ).toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it("leaves a suggestion without checked facts as it came", async () => {
    ruleGives({ "Sol Ring": [80, "rule"] });
    openPanel({
      suggestions: [
        suggestionOf("Sol Ring", 4),
        { ...suggestionOf("Mind Stone", 1), evidence: undefined },
      ],
    });

    expect(await screen.findByText("$80.00")).toBeInTheDocument();
    expect(screen.getByText("Mind Stone")).toBeInTheDocument();
    expect(asked).toEqual([{ deckId: DECK_ID, names: ["Sol Ring"] }]);
  });

  it("asks nothing for a guest's deck", async () => {
    ruleGives({ "Sol Ring": [80, "rule"] });
    useDeckStore.setState({
      decks: { [GUEST_DECK_ID]: aDeck({ id: GUEST_DECK_ID }) },
      activeDeckId: GUEST_DECK_ID,
    });
    openPanel({ limit: 3 });

    expect(
      await screen.findByText("Over your limit of $3.00")
    ).toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it("is explained in French", async () => {
    ruleGives({ "Sol Ring": [80, "rule"] });
    openPanel({ locale: "fr" });

    expect(
      await screen.findByText("Prix de l’édition choisie par votre règle")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/^Au-dessus de votre limite de 50,00/)
    ).toBeInTheDocument();
  });
});
