import React from "react";
import { act, screen, within, type RenderResult } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { renderWithProviders } from "@/test/render";
import { aDeck } from "@/test/builders/deck";
import { aDeckCard } from "@/test/builders/card";
import {
  divergenceCard,
  RULE_DIVERGENCE_DECK,
  sharedDeckOf,
} from "@/lib/deck/fixtures/rule-divergence-deck";
import type { ApiCard, ApiSharedDeck } from "@/lib/deck/share-types";
import { computeDeckStats } from "@/lib/deck/stats";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { useReaderViewPreferencesStore } from "@/lib/ui/reader-view-preferences";
import { ManaCurve } from "./ManaCurve";
import { ShareDeckView } from "./ShareDeckView";

vi.mock(import("next/navigation"), () => ({
  useRouter: () => ({
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));
vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

// The page remembers its reader's view in the browser, which every test here shares.
beforeEach(() => {
  useReaderViewPreferencesStore.setState(
    useReaderViewPreferencesStore.getInitialState(),
    true
  );
});

/** Where the share link's table view lives. */
const TABLE_HREF = "/share/abc123XYZ-_0/table";

const ATRAXA = "d0d33d52-3d28-4635-b985-51e126289259";
const SOL_RING = "fc817e07-c1f3-469f-9cf7-0945dea7400f";

/** A card saved before Scryfall's 2026-10-14 WebP change, with its JPEG URLs. */
function storedCard(
  id: string,
  name: string,
  extra: Partial<ApiCard>
): ApiCard {
  const path = `front/${id[0]}/${id[1]}/${id}.jpg?1599707796`;
  return {
    id: `row-${name}`,
    name,
    manaCost: "",
    cmc: 1,
    typeLine: "Artifact",
    colorIdentity: [],
    imageUri: `https://cards.scryfall.io/normal/${path}`,
    artCropUri: `https://cards.scryfall.io/art_crop/${path}`,
    category: "artifact",
    quantity: 1,
    isCommander: false,
    isPartner: false,
    isGameChanger: false,
    zone: "main",
    ...extra,
  };
}

const deck: ApiSharedDeck = {
  id: "deck-1",
  name: "Superfriends",
  format: "commander",
  targetBracket: 3,
  budget: null,
  cards: [
    storedCard(ATRAXA, "Atraxa", { category: "commander", isCommander: true }),
    storedCard(SOL_RING, "Sol Ring", {}),
  ],
};

/** Scryfall's WebP version of a stored card image: the whole card, at the size of a grid. */
function wholeCardUrl(id: string): string {
  return `https://cards.scryfall.io/grid/front/${id[0]}/${id[1]}/${id}.webp?1599707796`;
}

/** Scryfall's two names for the art alone, cropped out of its card: the JPEG's and the WebP's. */
const ART_CROP_URL = /cards\.scryfall\.io\/art(?:_crop)?\//;

describe("ShareDeckView images", () => {
  // The art crop drops the artist's name, so this page draws whole cards only.
  // Scryfall retires its JPEGs, which older decks still store.
  it("draws the commander whole from Scryfall's WebP version of its stored JPEG, and no art crop", () => {
    const { container } = renderWithIntl(
      <ShareDeckView tableHref={TABLE_HREF} deck={deck} />
    );

    expect(screen.getByRole("img", { name: "Atraxa" })).toHaveAttribute(
      "src",
      wholeCardUrl(ATRAXA)
    );
    expect(container.innerHTML).not.toMatch(ART_CROP_URL);
    expect(container.innerHTML).not.toContain("cards.scryfall.io/normal/");
  });

  it("lists the other cards as text, and draws them whole in the card view", async () => {
    const user = userEvent.setup();
    const { container } = renderWithIntl(
      <ShareDeckView tableHref={TABLE_HREF} deck={deck} />
    );
    expect(screen.getByText("Sol Ring")).toBeInTheDocument();
    expect(container.innerHTML).not.toContain(SOL_RING);

    await user.click(screen.getByRole("button", { name: "Card view" }));

    expect(screen.getByRole("img", { name: "Sol Ring" })).toHaveAttribute(
      "src",
      wholeCardUrl(SOL_RING)
    );
    expect(container.innerHTML).not.toMatch(ART_CROP_URL);
    expect(container.innerHTML).not.toContain("cards.scryfall.io/normal/");
  });
});

// ─── The header, with and without commander art (I-13) ───────────────────────

const COMMANDER_PATH = `front/d/0/${ATRAXA}.jpg?1599707796`;

/** A commander's two stored images: the whole card, and its art crop. */
const COMMANDER_IMAGES = {
  imageUri: `https://cards.scryfall.io/normal/${COMMANDER_PATH}`,
  artCropUri: `https://cards.scryfall.io/art_crop/${COMMANDER_PATH}`,
} as const;

/** A commander saved without any image. */
const NO_IMAGES = { imageUri: "", artCropUri: "" } as const;

/**
 * A Commander deck led by Thrasios with Tymna as partner (both have Partner,
 * CR 702.124a).
 */
function partnerDeck(
  commanderImages: Pick<DeckCard, "imageUri" | "artCropUri">
): Deck {
  return aDeck({
    name: "Thrasios Tymna",
    commander: aDeckCard({
      id: "thrasios",
      name: "Thrasios, Triton Hero",
      category: "commander",
      ...commanderImages,
    }),
    partner: aDeckCard({
      id: "tymna",
      name: "Tymna the Weaver",
      category: "commander",
    }),
    cards: [aDeckCard({ id: "sol-ring", name: "Sol Ring", category: "ramp" })],
  });
}

const COMMANDERS = [
  { commander: "with art", images: COMMANDER_IMAGES },
  { commander: "without art", images: NO_IMAGES },
] as const;

/**
 * The colour classes of every text in `root`: `text-white`, `text-green-400`,
 * `text-[var(--text-primary)]`. A size (`text-xs`, `text-[0.8125rem]`) or a
 * wrapping (`text-balance`) is not a colour.
 */
function textColoursIn(root: HTMLElement): readonly string[] {
  return [root, ...root.querySelectorAll("[class]")]
    .flatMap((element) => (element.getAttribute("class") ?? "").split(/\s+/))
    .filter((name) =>
      /^text-(?:\[(?:var|#|rgb)|white|black|[a-z]+-\d{2,3})/.test(name)
    );
}

/**
 * The text colours that `src/styles/contrast.test.ts` holds to 4.5:1 on every
 * surface of both themes: the two text tokens, and the status hue of the
 * bracket tag, which the theme maps onto a `--tone-*` token.
 */
const READABLE_TEXT_COLOURS: ReadonlySet<string> = new Set([
  "text-[var(--text-primary)]",
  "text-[var(--text-secondary)]",
  "text-amber-400",
]);

describe("ShareDeckView header", () => {
  it.each(COMMANDERS)(
    "writes the header of a deck whose commander is $commander in colours readable in both themes, never in white",
    ({ images }) => {
      renderSharedPage(partnerDeck(images));

      const colours = textColoursIn(screen.getByTestId("share-header"));

      expect(colours).toContain("text-[var(--text-primary)]");
      expect(
        colours.filter((colour) => !READABLE_TEXT_COLOURS.has(colour))
      ).toEqual([]);
    }
  );

  // The stored key of Duel Commander is "duel", a word that names no format to a reader.
  it("names the format as the format picker does", () => {
    renderSharedPage({ ...partnerDeck(NO_IMAGES), format: "duel" });

    expect(
      within(screen.getByTestId("share-header")).getByText("Duel Commander")
    ).toBeInTheDocument();
  });

  it("names the deck, its commanders, its format and its size in the header, under the way home", () => {
    renderSharedPage(partnerDeck(NO_IMAGES));
    const header = within(screen.getByTestId("share-header"));

    expect(
      header.getByRole("heading", { level: 1, name: "Thrasios Tymna" })
    ).toHaveClass("text-[var(--text-primary)]");
    expect(
      header.getByText("Thrasios, Triton Hero + Tymna the Weaver")
    ).toHaveClass("text-[var(--text-secondary)]");
    expect(header.getByText("Commander", { exact: true })).toHaveClass(
      "text-[var(--text-secondary)]"
    );
    expect(header.getByText("3 cards")).toHaveClass(
      "text-[var(--text-secondary)]"
    );
    expect(screen.getByRole("link", { name: "MagicAIBuilder" })).toHaveClass(
      "text-[var(--text-primary)]"
    );
    expect(screen.getByText("Read-only")).toHaveClass(
      "text-[var(--text-secondary)]"
    );
  });

  it("shows the commander's card whole beside the header, with nothing written on it and no art behind the text", () => {
    const { container } = renderSharedPage(partnerDeck(COMMANDER_IMAGES));

    const card = screen.getByRole("img", { name: "Thrasios, Triton Hero" });

    expect(card).toHaveAttribute("src", wholeCardUrl(ATRAXA));
    expect(card).not.toHaveClass("object-cover");
    expect(screen.getByTestId("share-header")).not.toContainElement(card);
    expect(container.querySelector('[style*="background-image"]')).toBeNull();
    expect(container.innerHTML).not.toContain("gradient-to");
  });
});

describe("ShareDeckView command zone", () => {
  // A companion starts the game outside the deck (CR 702.139a), so no category of the list holds it.
  it("names a card of the command zone saved without an image, the companion included", () => {
    renderSharedPage({
      ...partnerDeck(NO_IMAGES),
      companion: aDeckCard({
        id: "lurrus",
        name: "Lurrus of the Dream-Den",
        category: "companion",
      }),
    });

    expect(screen.getByText("Thrasios, Triton Hero")).toBeInTheDocument();
    expect(screen.getByText("Tymna the Weaver")).toBeInTheDocument();
    expect(screen.getByText("Lurrus of the Dream-Den")).toBeInTheDocument();
  });
});

// ─── The mana curve: the builder's chart, read-only (I-37) ─────────────────────

/** Two Islands, a creature and an instant at mana value 2: medians 2 and 1, total 4. */
const TWO_DROP_DECK = aDeck({
  cards: [
    aDeckCard({
      id: "bears",
      name: "Grizzly Bears",
      manaCost: "{1}{G}",
      cmc: 2,
      typeLine: "Creature — Bear",
      colorIdentity: ["G"],
      category: "creature",
    }),
    aDeckCard({
      id: "counterspell",
      name: "Counterspell",
      manaCost: "{U}{U}",
      cmc: 2,
      typeLine: "Instant",
      colorIdentity: ["U"],
      category: "removal",
    }),
    aDeckCard({
      id: "island",
      name: "Island",
      typeLine: "Basic Land — Island",
      colorIdentity: ["U"],
      category: "land",
      quantity: 2,
    }),
  ],
});

function renderSharedPage(deck: Deck): RenderResult {
  return renderWithProviders(
    <ShareDeckView tableHref={TABLE_HREF} deck={sharedDeckOf(deck)} />
  );
}

/** The builder's chart for the same deck, as `DeckStats` draws it from `deckAnalysisCards`. */
function renderBuilderChart(deck: Deck): RenderResult {
  const analysisCards = [deck.commander, deck.partner, ...deck.cards].filter(
    (card) => card !== null
  );
  return renderWithProviders(
    <ManaCurve curve={computeDeckStats(deck).manaCurve} cards={analysisCards} />
  );
}

/** The roles of every control that could change a deck: none may sit in a read-only list. */
const EDITING_ROLES = [
  "button",
  "link",
  "textbox",
  "checkbox",
  "spinbutton",
] as const;

/** The mana curve bars that hold cards, as their accessible labels. */
function filledCurveBars(scope: HTMLElement): readonly string[] {
  return within(scope)
    .getAllByRole("button", { name: /^Mana value \d/ })
    .map((bar) => bar.getAttribute("aria-label") ?? "")
    .filter((label) => !label.endsWith("0 permanents, 0 spells"));
}

/** The curve's median line and total mana value line. */
function curveFigures(scope: HTMLElement): readonly (string | null)[] {
  return [
    within(scope).getByText(/^Median /).textContent,
    within(scope).getByText(/^Total mana value /).textContent,
  ];
}

describe("ShareDeckView mana curve", () => {
  it("splits a mana value's bar into permanents and spells and shows the medians and the total mana value", () => {
    renderSharedPage(TWO_DROP_DECK);

    expect(
      screen.getByRole("button", {
        name: "Mana value 2: 1 permanent, 1 spell",
      })
    ).toBeInTheDocument();
    expect(screen.getByText("Median 2, or 1 with lands")).toBeInTheDocument();
    expect(screen.getByText("Total mana value 4")).toBeInTheDocument();
  });

  it("lists a mana value's cards on click, with nothing that edits the deck", async () => {
    const user = userEvent.setup();
    renderSharedPage(TWO_DROP_DECK);

    await user.click(
      screen.getByRole("button", { name: "Mana value 2: 1 permanent, 1 spell" })
    );

    const list = screen.getByRole("region", { name: "Mana value 2 · 2 cards" });
    expect(within(list).getByText("Grizzly Bears")).toBeInTheDocument();
    expect(within(list).getByText("Creature — Bear")).toBeInTheDocument();
    expect(within(list).getByText("Counterspell")).toBeInTheDocument();
    expect(within(list).getByText("Instant")).toBeInTheDocument();
    for (const role of EDITING_ROLES) {
      expect(within(list).queryAllByRole(role)).toEqual([]);
    }
  });

  it("titles the chart once, as a heading at the level of the Stats panel's", () => {
    renderSharedPage(TWO_DROP_DECK);

    expect(screen.getAllByText("Mana Curve")).toEqual([
      screen.getByRole("heading", { level: 3, name: "Mana Curve" }),
    ]);
    expect(
      screen.getByRole("heading", { level: 3, name: "Stats" })
    ).toBeInTheDocument();
  });

  it("titles the colours as a heading too, once", () => {
    renderSharedPage(TWO_DROP_DECK);

    expect(screen.getAllByText("Color Distribution")).toEqual([
      screen.getByRole("heading", { level: 3, name: "Color Distribution" }),
    ]);
  });
});

// ─── The shared page's numbers against the builder's (B2-41) ──────────────────
//
// A player who shares a deck and the person who opens the link read the same
// numbers. These tests render the page for the deck in
// `lib/deck/fixtures/rule-divergence-deck.ts`, whose rows make a count of rows,
// of every zone or of categories disagree with `computeDeckStats`, and assert
// that the page agrees with it. One oddity stays pinned: the half mana value.
// `lib/deck/rule-divergences.characterization.test.ts` pins what still
// diverges elsewhere. They live in this file because rendering the page needs
// the `@/i18n/navigation` stub above, and a new file may not add a mock of a
// repository module (ADR 0005, rule 5).

const DECK = RULE_DIVERGENCE_DECK;

/** The value beside a label in the page's Stats panel. */
function statValue(label: string): string | null {
  const panel = screen.getByRole("heading", { name: "Stats" }).parentElement;
  if (!panel) throw new Error("the Stats panel has no container");
  return within(panel).getByText(label).nextElementSibling?.textContent ?? null;
}

/** The colour bar's segments, as "<colour>: <count>". */
function colourSegments(container: HTMLElement): readonly string[] {
  return [...container.querySelectorAll("[title]")]
    .map((segment) => segment.getAttribute("title") ?? "")
    .filter((title) => /^(White|Blue|Black|Red|Green|Colorless): /.test(title));
}

describe("ShareDeckView against computeDeckStats", () => {
  it("counts copies for the card total and the land count, as the builder does: 24 and 20, Evolving Wilds filed as ramp included, the companion and Considering left out (B2-41)", () => {
    const stats = computeDeckStats(DECK);

    renderSharedPage(DECK);

    expect(statValue("Total cards")).toBe("24");
    expect(statValue("Lands")).toBe("20");
    expect(screen.getByText("24 cards")).toBeInTheDocument();
    expect(stats.totalCards).toBe(24);
    expect(stats.lands).toBe(20);
  });

  it("counts the copies filed under creatures, ramp and removal, as the builder does (B2-41)", () => {
    const sixtyCards = aDeck({
      cards: [
        aDeckCard({ id: "elves", category: "creature", quantity: 4 }),
        aDeckCard({ id: "growth", category: "ramp", quantity: 3 }),
        aDeckCard({ id: "bolt", category: "removal", quantity: 2 }),
      ],
    });
    const stats = computeDeckStats(sixtyCards);

    renderSharedPage(sixtyCards);

    expect(statValue("Creatures")).toBe("4");
    expect(statValue("Ramp")).toBe("3");
    expect(statValue("Removal")).toBe("2");
    expect([stats.creatures, stats.ramp, stats.removal]).toEqual([4, 3, 2]);
  });

  it("draws the builder's mana curve, without the companion or Considering, with the builder's medians and total (I-37)", () => {
    const sharedPage = renderSharedPage(DECK);
    const builderChart = renderBuilderChart(DECK);

    expect(filledCurveBars(sharedPage.container)).toEqual([
      "Mana value 0: 1 permanent, 0 spells",
      "Mana value 3: 1 permanent, 2 spells",
      "Mana value 5: 1 permanent, 0 spells",
    ]);
    expect(filledCurveBars(sharedPage.container)).toEqual(
      filledCurveBars(builderChart.container)
    );
    expect(curveFigures(sharedPage.container)).toEqual([
      "Median 3, or 0 with lands",
      "Total mana value 14",
    ]);
    expect(curveFigures(sharedPage.container)).toEqual(
      curveFigures(builderChart.container)
    );
  });

  it("shows the builder's average mana value in the Stats panel, without the companion or Considering (I-37)", () => {
    const stats = computeDeckStats(DECK);

    renderSharedPage(DECK);

    expect(stats.avgCmc).toBe(2.25);
    expect(statValue("Avg. CMC")).toBe(stats.avgCmc.toFixed(2));
  });

  it("shows the Stats panel's average under the mana curve, not an average of the bars (I-37)", () => {
    renderSharedPage(DECK);

    expect(statValue("Avg. CMC")).toBe("2.25");
    expect(screen.getByText(/^Avg CMC: /).textContent).toBe("Avg CMC: 2.25");
  });

  it("writes both averages with a decimal comma for a French reader (I-37)", () => {
    renderWithProviders(
      <ShareDeckView tableHref={TABLE_HREF} deck={sharedDeckOf(DECK)} />,
      {
        locale: "fr",
      }
    );

    expect(screen.getByText("CMC moy.").nextElementSibling?.textContent).toBe(
      "2,25"
    );
    expect(screen.getByText(/^CMC moyen : /).textContent).toBe(
      "CMC moyen : 2,25"
    );
  });

  it("names every line of the Stats panel in French, the price per card included", () => {
    const shared = { ...sharedDeckOf(DECK), budget: 5 };
    renderWithProviders(
      <ShareDeckView tableHref={TABLE_HREF} deck={shared} />,
      { locale: "fr" }
    );

    const panel = screen.getByRole("heading", { name: "Stats" }).parentElement;
    const labels = [...(panel?.children ?? [])]
      .slice(1)
      .map((row) => row.firstElementChild?.textContent);
    expect(labels).toEqual([
      "Bracket",
      "Total cartes",
      "CMC moy.",
      "Terrains",
      "Créatures",
      "Rampe",
      "Pioche",
      "Retrait",
      "Game Changers",
      "Budget",
    ]);
    expect(statValue("Budget")).toMatch(/^5,00\s\$US\/carte$/);
  });

  it("shows 0.00 in the Stats panel and a dash under the mana curve for an empty deck", () => {
    renderSharedPage(aDeck());

    expect(statValue("Avg. CMC")).toBe("0.00");
    expect(screen.getByText(/^Avg CMC: /).textContent).toBe("Avg CMC: —");
  });

  it("draws the colour bar from the mana symbols of each nonland card's copies, as the builder does (B2-41)", () => {
    const stats = computeDeckStats(DECK);

    const { container } = renderSharedPage(DECK);

    expect(colourSegments(container)).toEqual(["Blue: 2", "Green: 3"]);
    expect(stats.colorDistribution).toEqual({ G: 3, U: 2 });
  });

  it("leaves the Game Changer and the card-draw row of Considering out, as the builder does: 1 each (B2-41)", () => {
    const stats = computeDeckStats(DECK);

    renderSharedPage(DECK);

    expect(screen.getByText("1 Game Changer")).toBeInTheDocument();
    expect(statValue("Game Changers")).toBe("1");
    expect(statValue("Card draw")).toBe("1");
    expect(stats.gameChangersCount).toBe(1);
    expect(stats.draw).toBe(1);
  });

  it("draws no bar for a half mana value, as the builder's chart does not: computeDeckStats keeps a 0.5 key no bucket shows, though the median counts it (pinned)", () => {
    // An Un-set card: Scryfall gives Little Girl a mana value of 0.5.
    const halfManaDeck: Deck = {
      ...DECK,
      commander: null,
      companion: null,
      cards: [
        divergenceCard({
          name: "Little Girl",
          manaCost: "{HW}",
          cmc: 0.5,
          typeLine: "Creature — Human Child",
          colorIdentity: ["W"],
          category: "creature",
        }),
      ],
      maybeboard: [],
    };
    const stats = computeDeckStats(halfManaDeck);

    const sharedPage = renderSharedPage(halfManaDeck);
    const builderChart = renderBuilderChart(halfManaDeck);

    expect(filledCurveBars(sharedPage.container)).toEqual([]);
    expect(stats.manaCurve).toEqual({ 0.5: 1 });
    expect(filledCurveBars(builderChart.container)).toEqual([]);
    expect(curveFigures(sharedPage.container)).toEqual([
      "Median 0.5, or 0.5 with lands",
      "Total mana value 0.5",
    ]);
    expect(curveFigures(sharedPage.container)).toEqual(
      curveFigures(builderChart.container)
    );
  });
});

describe("ShareDeckView export (I-50 requirement 5.2)", () => {
  it("copies the shared list for a link holder without an account", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ShareDeckView tableHref={TABLE_HREF} deck={deck} />, {
      session: null,
    });

    await user.click(screen.getByRole("button", { name: "Export" }));
    await act(() => vi.dynamicImportSettled());
    await user.click(
      await screen.findByRole("button", { name: "Copy for Moxfield" })
    );

    expect(await navigator.clipboard.readText()).toBe(
      "// Commander\n1 Atraxa\n\n// Deck\n1 Sol Ring"
    );
  });
});

describe("ShareDeckView table view (I-50 requirement 6.1)", () => {
  it.each([
    ["en", "Table view"],
    ["fr", "Vue de table"],
  ] as const)("links it under %s, behind the same token", (locale, name) => {
    renderWithIntl(<ShareDeckView tableHref={TABLE_HREF} deck={deck} />, {
      locale,
    });

    expect(screen.getByRole("link", { name })).toHaveAttribute(
      "href",
      TABLE_HREF
    );
  });
});

// Brackets and the Game Changers list are Commander's
// (https://magic.wizards.com/en/formats/commander, read 2026-12-23).
describe("ShareDeckView of a deck without brackets", () => {
  function sharedIn(format: string): ApiSharedDeck {
    return {
      ...deck,
      format,
      cards: deck.cards.map((card) => ({ ...card, isGameChanger: true })),
    };
  }

  it("gives the target and the Game Changers of a Commander deck", () => {
    renderWithIntl(
      <ShareDeckView tableHref={TABLE_HREF} deck={sharedIn("commander")} />
    );

    const header = screen.getByTestId("share-header");
    expect(header).toHaveTextContent(/Bracket \d/);
    expect(header).toHaveTextContent(/Game Changer/);
    expect(screen.getAllByTitle("Game Changer")).not.toHaveLength(0);
  });

  it.each(["modern", "oathbreaker"])(
    "says nothing of either on a %s deck",
    (format) => {
      renderWithIntl(
        <ShareDeckView tableHref={TABLE_HREF} deck={sharedIn(format)} />
      );

      expect(screen.queryByText(/bracket/i)).toBeNull();
      expect(screen.queryByText(/game changers?$/i)).toBeNull();
      expect(screen.queryAllByTitle("Game Changer")).toEqual([]);
    }
  );
});
