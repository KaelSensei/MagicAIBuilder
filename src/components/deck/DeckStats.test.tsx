import { beforeAll, describe, it, expect, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import {
  renderWithIntl,
  renderWithProviders,
  type TestLocale,
} from "@/test/render";
import { aDeck } from "@/test/builders/deck";
import { aDeckCard } from "@/test/builders/card";
import { DeckStats } from "./DeckStats";
import { manaBaseCheckPanelCode } from "./ManaBaseCheckPanelSlot";
import type { DeckStats as DeckStatsData } from "@/lib/deck/analysis-types";
import type { DeckFormat } from "@/lib/deck/formats";
import type { Deck } from "@/lib/deck/types";
import { computeDeckStats } from "@/lib/deck/stats";
import { aManaBaseDeck } from "@/lib/deck/fixtures/mana-base-deck";
import type { FormatStats } from "@/lib/deck/format-stats";
import type { ManaAlignment } from "@/lib/deck/mana-alignment";
import type { TurnOnePlayability } from "@/lib/deck/turn-one";

// Pulls live price from the store; irrelevant to what is asserted here.
vi.mock(import("./DeckPriceDisplay"), () => ({ DeckPriceDisplay: () => null }));

function makeFormatStats(overrides: Partial<FormatStats> = {}): FormatStats {
  return {
    threats: 20,
    threatDensity: 0.4,
    interaction: 10,
    interactionRatio: 0.2,
    curveStatus: "on-target",
    threatStatus: "on-target",
    interactionStatus: "on-target",
    avgCmcTarget: [1.7, 2.8],
    threatDensityTarget: [0.3, 0.55],
    interactionRatioTarget: [0.15, 0.35],
    ...overrides,
  };
}

function makeAlignment(overrides: Partial<ManaAlignment> = {}): ManaAlignment {
  return {
    colors: [
      {
        color: "U",
        pips: 30,
        pipShare: 1,
        sources: 20,
        sourceShare: 1,
        gap: 0,
        status: "aligned",
        recommendedSources: 20,
      },
    ],
    totalPips: 30,
    totalSources: 20,
    colorlessSources: 0,
    isAligned: true,
    ...overrides,
  };
}

function makeStats(overrides: Partial<DeckStatsData> = {}): DeckStatsData {
  return {
    totalCards: 100,
    lands: 37,
    creatures: 25,
    ramp: 10,
    draw: 10,
    removal: 8,
    boardWipes: 3,
    avgCmc: 3.1,
    manaCurve: { 1: 5, 2: 15, 3: 20 },
    colorDistribution: { U: 30 },
    gameChangersCount: 0,
    gameChangersList: [],
    totalPrice: 100,
    overBudgetCards: [],
    bannedCards: [],
    colorIdentityViolations: [],
    commanderRuleIssues: [],
    flexibleLands: 0,
    formatStats: null,
    manaAlignment: null,
    turnOnePlayability: null,
    ...overrides,
  };
}

function renderStats(
  stats: DeckStatsData | null,
  format: DeckFormat = "commander",
  locale: TestLocale = "en"
) {
  return renderWithProviders(
    <DeckStats stats={stats} format={format} targetBracket={3} />,
    { locale }
  );
}

/** The deck-check row whose label is `label`. */
function checkRow(label: string): HTMLElement | null | undefined {
  return screen.getByText(label).parentElement?.parentElement;
}

/** The status icon on that row. */
function statusOfRow(label: string): string | null | undefined {
  return checkRow(label)
    ?.querySelector("[data-status]")
    ?.getAttribute("data-status");
}

describe("DeckStats", () => {
  // Bracket 3 asks for 12 ramp, 11 draw and 8 removal cards.
  it("tells a met, a nearly met and a missed target apart by their icon and in words", () => {
    renderStats(makeStats({ ramp: 5, draw: 9, removal: 8 }));

    expect(statusOfRow("Removal")).toBe("ok");
    expect(statusOfRow("Card draw")).toBe("warn");
    expect(statusOfRow("Ramp")).toBe("error");
    expect(checkRow("Removal")).toHaveTextContent(/8\/8.* Good$/);
    expect(checkRow("Card draw")).toHaveTextContent(/9\/11.* Warning$/);
    expect(checkRow("Ramp")).toHaveTextContent(/5\/12.* Problem$/);
  });

  it("tells a short deck from an oversized one in the total's own row", () => {
    const { unmount } = renderStats(makeStats({ totalCards: 80 }));
    expect(statusOfRow("Total cards")).toBe("warn");
    unmount();

    renderStats(makeStats({ totalCards: 104 }));
    expect(statusOfRow("Total cards")).toBe("error");
  });

  it("says the status in French to a French reader", () => {
    renderStats(makeStats({ ramp: 5, draw: 9 }), "commander", "fr");

    expect(screen.getAllByText("Problème")).not.toHaveLength(0);
    expect(screen.getAllByText("Attention")).not.toHaveLength(0);
  });

  it("prompts to build a deck when there are no stats", () => {
    renderStats(null);
    expect(screen.getByText(/build your deck to see stats/i)).toBeDefined();
  });

  describe("Commander", () => {
    it("counts cards against the 100-card deck size", () => {
      renderStats(makeStats());
      expect(screen.getByText("100/100")).toBeDefined();
    });

    // CR 903.5e: Whtz, the Bibliophile's deck has no maximum size.
    it("shows the bare count of a deck whose commander lifts the maximum", () => {
      renderWithIntl(
        <DeckStats
          stats={makeStats({ totalCards: 200 })}
          format="commander"
          sizeRule={{ minimum: 100, maximum: null, formatBound: "exact" }}
          targetBracket={3}
        />
      );
      expect(screen.getByText("200")).toBeDefined();
      expect(screen.queryByText("200/100")).toBeNull();
    });

    it("shows the bracket benchmarks", () => {
      renderStats(makeStats());
      expect(screen.getByText("Ramp")).toBeDefined();
      expect(screen.getByText("Card draw")).toBeDefined();
    });

    it("shows no format panel — bracket scoring covers it", () => {
      renderStats(makeStats());
      expect(screen.queryByText(/Commander Checks/i)).toBeNull();
    });
  });

  describe("non-Commander formats", () => {
    // CR 100.2a: a constructed deck holds at least 60 cards, not Commander's 100.
    it("counts cards against the format's deck size, not Commander's 100", () => {
      renderStats(makeStats({ totalCards: 60 }), "modern");
      expect(screen.getByText("60/60+")).toBeDefined();
    });

    // Bracket targets are Commander's; a Modern deck was showing "target for B3".
    it("hides the bracket benchmarks", () => {
      renderStats(makeStats({ totalCards: 60 }), "modern");
      expect(screen.queryByText("Ramp")).toBeNull();
      expect(screen.queryByText(/target for B3/i)).toBeNull();
    });

    it("shows the format panel headed by the format name", () => {
      renderStats(
        makeStats({ totalCards: 60, formatStats: makeFormatStats() }),
        "modern"
      );
      expect(screen.getByText("Modern Checks")).toBeDefined();
    });

    it("renders threat and interaction counts with their share of non-lands", () => {
      renderStats(
        makeStats({ totalCards: 60, formatStats: makeFormatStats() }),
        "modern"
      );
      expect(screen.getByText("20 · 40%")).toBeDefined();
      expect(screen.getByText("10 · 20%")).toBeDefined();
    });

    it("shows the format's own curve band", () => {
      renderStats(
        makeStats({ totalCards: 60, formatStats: makeFormatStats() }),
        "modern"
      );
      expect(screen.getByText("1.7–2.8")).toBeDefined();
    });

    it("rounds shares to whole percentages", () => {
      renderStats(
        makeStats({
          totalCards: 60,
          formatStats: makeFormatStats({
            interaction: 7,
            interactionRatio: 7 / 36,
          }),
        }),
        "modern"
      );
      expect(screen.getByText("7 · 19%")).toBeDefined();
    });

    it("writes the threat and interaction shares the French way for a French reader", () => {
      renderStats(
        makeStats({ totalCards: 60, formatStats: makeFormatStats() }),
        "modern",
        "fr"
      );
      // Intl writes the French percent sign after a narrow no-break space.
      expect(screen.getByText(/^20 · 40\s%$/u)).toBeDefined();
      expect(screen.getByText(/^10 · 20\s%$/u)).toBeDefined();
    });
  });

  describe("mana alignment", () => {
    /** The alignment card, so colour names can be told apart from ColorDistribution's. */
    function alignmentPanel(): HTMLElement {
      const heading = screen.getByText("Mana Alignment");
      const panel = heading.parentElement;
      if (!panel) throw new Error("mana alignment panel has no container");
      return panel;
    }

    it("stays hidden when there is nothing to align", () => {
      renderStats(makeStats({ manaAlignment: null }));
      expect(screen.queryByText(/mana alignment/i)).toBeNull();
    });

    it("names each colour the deck plays", () => {
      renderStats(makeStats({ manaAlignment: makeAlignment() }));
      // Scoped to the panel: ColorDistribution names the colours too.
      expect(within(alignmentPanel()).getByText("Blue")).toBeDefined();
    });

    it("shows sources against the recommendation and the pip share", () => {
      renderStats(makeStats({ manaAlignment: makeAlignment() }));
      expect(screen.getByText("20/20 sources · 100% of pips")).toBeDefined();
    });

    it("reports the shortfall for an under-supported colour", () => {
      const alignment = makeAlignment({
        colors: [
          {
            color: "W",
            pips: 20,
            pipShare: 0.8,
            sources: 4,
            sourceShare: 0.2,
            gap: -60,
            status: "under",
            recommendedSources: 16,
          },
        ],
        isAligned: false,
      });
      renderStats(makeStats({ manaAlignment: alignment }));
      expect(screen.getByText("4/16 sources · 80% of pips")).toBeDefined();
    });

    it("writes the pip share the French way for a French reader", () => {
      renderStats(
        makeStats({ manaAlignment: makeAlignment() }),
        "commander",
        "fr"
      );
      // Intl writes the French percent sign after a narrow no-break space.
      expect(
        screen.getByText(/^20\/20 sources · 100\s% des pips$/u)
      ).toBeDefined();
    });

    it("lists colourless-only lands separately when the deck runs any", () => {
      renderStats(
        makeStats({ manaAlignment: makeAlignment({ colorlessSources: 3 }) })
      );
      expect(screen.getByText("Colourless only")).toBeDefined();
    });

    it("omits the colourless row when every land makes coloured mana", () => {
      renderStats(
        makeStats({ manaAlignment: makeAlignment({ colorlessSources: 0 }) })
      );
      expect(screen.queryByText("Colourless only")).toBeNull();
    });
  });

  describe("mana base check (I-58 slice 3)", () => {
    /** The Stats panel of the mana base fixture deck, with the deck the builder passes. */
    function renderCheckedStats() {
      const deck = aManaBaseDeck();
      const stats = computeDeckStats(deck);
      return renderWithProviders(
        <DeckStats
          stats={{ ...stats, manaAlignment: makeAlignment() }}
          format="commander"
          targetBracket={3}
          manaBaseDeck={deck}
        />
      );
    }

    // DeckStats loads the check's panel on demand (I-71 slice 7). Loading its code here makes
    // this block's renders draw the panel at once: the wait below covers React's render only, and
    // "shows no check" reads a DeckStats that would draw the panel at once, as before it was lazy.
    beforeAll(() => manaBaseCheckPanelCode.load());

    it("shows the check the builder passes, in place of Mana Alignment's proportional advice", async () => {
      renderCheckedStats();

      await screen.findByRole("heading", { name: "Mana base check" });
      // The loaded panel, not the stand-in that holds its place while its code loads.
      expect(
        screen.getByRole("region", { name: "Mana base check" })
      ).not.toHaveAttribute("aria-busy");
      // The check's source targets replace the pip-proportional recommendation (I-58 slice 3).
      expect(screen.queryByText("Mana Alignment")).toBeNull();
    });

    it("works the check out from the average mana value the panel shows", async () => {
      const deck = aManaBaseDeck();
      renderWithProviders(
        <DeckStats
          stats={{ ...computeDeckStats(deck), avgCmc: 4.25 }}
          format="commander"
          manaBaseDeck={deck}
        />
      );

      const check = await screen.findByRole("region", {
        name: "Mana base check",
      });
      expect(check).toHaveTextContent(/average mana value[^.]*4\.25/i);
    });

    it("keeps Mana Alignment when the builder passes no check", () => {
      renderStats(makeStats({ manaAlignment: makeAlignment() }));
      expect(screen.getByText("Mana Alignment")).toBeDefined();
    });

    it("shows no check when the builder passes none", () => {
      renderStats(makeStats());
      expect(
        screen.queryByRole("heading", { name: "Mana base check" })
      ).toBeNull();
    });
  });

  describe("turn 1 playability", () => {
    function makePlayability(
      overrides: Partial<TurnOnePlayability> = {}
    ): TurnOnePlayability {
      return {
        anyPlay: 0.62,
        byColor: [{ color: "G", spells: 8, sources: 24, probability: 0.51 }],
        oneDrops: 8,
        lands: 24,
        deckSize: 60,
        ...overrides,
      };
    }

    it("stays hidden when the deck has no one-drops", () => {
      renderStats(makeStats({ turnOnePlayability: null }));
      expect(screen.queryByText("Turn 1 Playability")).toBeNull();
    });

    it("shows the colour-blind chance as a whole percentage", () => {
      renderStats(makeStats({ turnOnePlayability: makePlayability() }));
      expect(screen.getByText("62%")).toBeDefined();
    });

    it("writes the turn-one chances the French way for a French reader", () => {
      renderStats(
        makeStats({ turnOnePlayability: makePlayability() }),
        "commander",
        "fr"
      );
      // Intl writes the French percent sign after a narrow no-break space.
      expect(screen.getByText(/^62\s%$/u)).toBeDefined();
      expect(screen.getByText(/^51\s%$/u)).toBeDefined();
    });

    it("names the colour on each per-colour row", () => {
      renderStats(makeStats({ turnOnePlayability: makePlayability() }));
      expect(screen.getByText("Green one-drop")).toBeDefined();
    });

    it("counts the one-drops in the footnote, pluralised", () => {
      renderStats(
        makeStats({ turnOnePlayability: makePlayability({ oneDrops: 1 }) })
      );
      expect(screen.getByText(/1 one-mana spell\./)).toBeDefined();
    });

    it("renders no colour rows for a deck of colourless one-drops", () => {
      renderStats(
        makeStats({ turnOnePlayability: makePlayability({ byColor: [] }) })
      );
      // Anchored to a colour name: "Any one-drop" is the headline, not a row.
      expect(
        screen.queryByText(/^(White|Blue|Black|Red|Green) one-drop$/)
      ).toBeNull();
      expect(screen.getByText("Any one-drop")).toBeDefined();
    });
  });

  describe("average mana value (I-37)", () => {
    /** Three 2-drops and Emrakul, the Promised End (13) under The Gitrog Monster (5): 19 / 4. */
    const COMMANDER_DECK = aDeck({
      commander: aDeckCard({
        id: "gitrog",
        name: "The Gitrog Monster",
        cmc: 5,
        typeLine: "Legendary Creature — Frog Horror",
        category: "creature",
      }),
      cards: [
        aDeckCard({
          id: "bears",
          name: "Grizzly Bears",
          cmc: 2,
          typeLine: "Creature — Bear",
          category: "creature",
        }),
        aDeckCard({
          id: "counterspell",
          name: "Counterspell",
          cmc: 2,
          typeLine: "Instant",
          category: "removal",
        }),
        aDeckCard({
          id: "signet",
          name: "Arcane Signet",
          cmc: 2,
          typeLine: "Artifact",
          category: "ramp",
        }),
        aDeckCard({
          id: "emrakul",
          name: "Emrakul, the Promised End",
          cmc: 13,
          typeLine: "Legendary Creature — Eldrazi",
          category: "creature",
        }),
      ],
    });

    /** Renders the panel as the builder does: the deck's stats, and its analysis cards with the commander. */
    function renderDeckStats(deck: Deck, locale: TestLocale = "en") {
      const analysisCards = [deck.commander, ...deck.cards].filter(
        (card) => card !== null
      );
      return renderWithProviders(
        <DeckStats
          stats={computeDeckStats(deck)}
          format={deck.format}
          cards={analysisCards}
          targetBracket={3}
        />,
        { locale }
      );
    }

    /** The value beside a label in the Deck checks panel. */
    function panelValue(label: string): string | null {
      return (
        screen.getByText(label).parentElement?.nextElementSibling
          ?.textContent ?? null
      );
    }

    it("shows the panel's average under the curve: the commander left out, a 13-drop counted at 13", () => {
      renderDeckStats(COMMANDER_DECK);

      expect(panelValue("Avg CMC")).toBe("4.75");
      expect(screen.getByText(/^Avg CMC: /).textContent).toBe("Avg CMC: 4.75");
    });

    it("keeps the commander and the 13-drop on the curve's bars", () => {
      renderDeckStats(COMMANDER_DECK);

      expect(
        screen.getByRole("button", {
          name: "Mana value 2: 2 permanents, 1 spell",
        })
      ).toBeEnabled();
      expect(
        screen.getByRole("button", {
          name: "Mana value 5: 1 permanent, 0 spells",
        })
      ).toBeEnabled();
      expect(
        screen.getByRole("button", {
          name: "Mana value 7+: 1 permanent, 0 spells",
        })
      ).toBeEnabled();
    });

    it("writes both averages with a decimal comma for a French reader", () => {
      renderDeckStats(COMMANDER_DECK, "fr");

      expect(panelValue("CMC moyen")).toBe("4,75");
      expect(screen.getByText(/^CMC moyen : /).textContent).toBe(
        "CMC moyen : 4,75"
      );
    });

    it("shows 0.00 in the panel and a dash under the curve for an empty deck", () => {
      renderDeckStats(aDeck());

      expect(panelValue("Avg CMC")).toBe("0.00");
      expect(screen.getByText(/^Avg CMC: /).textContent).toBe("Avg CMC: —");
    });
  });
});
