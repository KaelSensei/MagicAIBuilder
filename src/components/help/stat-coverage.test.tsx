/**
 * Every registered statistic explains itself (I-64 requirement 4.3): its real
 * component, fed with a deck that shows the figure, holds one info button, and
 * that button opens the definition the registry names, with a link to an anchor
 * or an article that exists.
 *
 * `SHOWN` has one entry per statistic, so a new one does not compile until it is
 * rendered here.
 */
import type { ReactElement } from "react";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ManaBaseCheckPanel } from "@/components/deck/ManaBaseCheckPanel";
import { BracketIndicator } from "@/components/deck/BracketIndicator";
import { CollectionStatsPanel } from "@/components/deck/CollectionStatsPanel";
import { DeckStats } from "@/components/deck/DeckStats";
import { OpeningHandEvidence } from "@/components/playtest/OpeningHandEvidence";
import { GLOSSARY_TERMS } from "@/content/glossary/terms";
import en from "@/content/help-tips/en.json";
import fr from "@/content/help-tips/fr.json";
import { METHODS_CONTENT } from "@/content/methods/methods";
import { useCollectionStore } from "@/lib/collection/store";
import { aManaBaseDeck } from "@/lib/deck/fixtures/mana-base-deck";
import { buildManaBaseCheck } from "@/lib/deck/mana-base-check";
import { computeDeckStats } from "@/lib/deck/stats";
import { useDeckStore } from "@/lib/deck/store";
import { assessed } from "@/lib/deck/testing/bracket-assessments";
import { GLOSSARY_PATH } from "@/lib/glossary/term";
import { HELP_ARTICLE_PATHS } from "@/lib/help/help-paths";
import {
  STAT_REGISTRY,
  type StatId,
  type StatTarget,
  type TipStatId,
} from "@/lib/help/stat-registry";
import { METHODS_PATH } from "@/lib/methods/method";
import { CombosPanel } from "@/modules/combos/ui/CombosPanel";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { HELP_TIP_CODE } from "./HelpTip";

vi.mock(import("next-auth/react"), async (importOriginal) => ({
  ...(await importOriginal()),
  useSession: () => ({
    data: { user: { id: "owner" }, expires: "2099-01-01T00:00:00.000Z" },
    status: "authenticated",
    update: vi.fn(),
  }),
}));

/** A deck that shows every figure of the statistics: a one-drop, a price, a banned card. */
const DECK = aDeck({
  cards: [
    aDeckCard({
      id: "elves",
      name: "Llanowar Elves",
      manaCost: "{G}",
      cmc: 1,
      typeLine: "Creature — Elf Druid",
      category: "ramp",
      price: 1,
    }),
    aDeckCard({
      id: "forest",
      name: "Forest",
      typeLine: "Basic Land — Forest",
      category: "land",
      quantity: 30,
    }),
    aDeckCard({ id: "lotus", name: "Black Lotus", isBanned: true }),
    aDeckCard({ id: "study", name: "Rhystic Study", isGameChanger: true }),
  ],
});

/** Three lands and four spells, a hand the keep rules judge. */
const HAND = [0, 1, 2, 3, 4, 5, 6].map((index) =>
  aDeckCard({
    id: `hand-${index}`,
    category: index < 3 ? "land" : "creature",
    typeLine: index < 3 ? "Basic Land — Forest" : "Creature — Elf",
    cmc: index < 3 ? 0 : 3,
  })
);

const statistics = (
  <DeckStats
    stats={computeDeckStats(DECK)}
    format="commander"
    cards={DECK.cards}
  />
);

const badge = (
  <BracketIndicator
    score={{
      overall: 4,
      dimensions: { ramp: 1, draw: 1, removal: 1, winSpeed: 1, avgCmc: 1 },
      warnings: [],
      gameChangers: 1,
      twoCardInfiniteCombos: 1,
    }}
    assessment={assessed(DECK)}
  />
);

const collection = <CollectionStatsPanel deck={DECK} />;

/** Where each statistic is shown. */
const SHOWN: Readonly<Record<StatId, ReactElement>> = {
  "bracket-estimate": badge,
  "game-changers": badge,
  "two-card-combos": badge,
  combos: <CombosPanel combos={[]} />,
  "mana-curve": statistics,
  "average-mana-value": statistics,
  "color-distribution": statistics,
  "deck-checks": statistics,
  "banned-cards": statistics,
  "mana-base": (
    <ManaBaseCheckPanel
      check={buildManaBaseCheck({ deck: aManaBaseDeck(), averageManaValue: 2 })}
    />
  ),
  "turn-one": statistics,
  "deck-price": statistics,
  "cards-owned": collection,
  "cards-missing": collection,
  "keep-advice": (
    <OpeningHandEvidence
      hand={HAND}
      keepRules={{
        mulligan: {
          mulliganCount: 0,
          firstMulliganFree: true,
          cardsToBottom: 0,
        },
        bracket: 3,
      }}
    />
  ),
};

/** The label each figure has on the page, which its button repeats. */
const LABELS: Readonly<Record<TipStatId, string>> = {
  "game-changers": "Game Changers",
  "two-card-combos": "Two-card combos",
  combos: "Combos",
  "mana-curve": "Mana Curve",
  "average-mana-value": "Avg CMC",
  "color-distribution": "Color Distribution",
  "deck-checks": "Deck Checks",
  "banned-cards": "Banned cards",
  "mana-base": "Mana base check",
  "turn-one": "Turn 1 Playability",
  "deck-price": "Deck Price",
  "cards-owned": "Owned",
  "cards-missing": "Missing",
  "keep-advice": "Keep or mulligan",
};

/** Every address an info button may lead to. */
const ADDRESSES: ReadonlySet<string> = new Set<string>([
  ...GLOSSARY_TERMS.map(({ id }) => `${GLOSSARY_PATH}#${id}`),
  ...METHODS_CONTENT.methods.map(({ id }) => `${METHODS_PATH}#${id}`),
  ...HELP_ARTICLE_PATHS,
]);

const REGISTERED: readonly (readonly [string, StatTarget])[] =
  Object.entries(STAT_REGISTRY);

/** The panel's component, with its statistics open: the collection folds them. */
async function show(shown: ReactElement): Promise<void> {
  renderWithProviders(shown);
  const folded = screen.queryByRole("button", { name: /^Deck collection/ });
  if (folded) await userEvent.click(folded);
}

beforeAll(async () => {
  await HELP_TIP_CODE.en.load();
  useDeckStore.setState({ decks: { [DECK.id]: DECK }, activeDeckId: DECK.id });
});

afterEach(() => {
  cleanup();
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
});

describe("the info button of each registered statistic", () => {
  it.each(Object.entries(LABELS))(
    "%s: one button, About %s, opens its definition",
    async (stat, label) => {
      const found = Object.entries(SHOWN).find(([id]) => id === stat);
      const definition = Object.entries(en).find(([id]) => id === stat)?.[1];
      if (!found || !definition) throw new Error(`${stat} is not registered`);
      await show(found[1]);

      // Strict: a second button on the same figure fails here.
      await userEvent.click(
        screen.getByRole("button", { name: `About ${label}` })
      );

      const panel = await screen.findByRole("note", { name: definition.name });
      expect(panel).toHaveTextContent(definition.definition);
      expect(panel).toHaveTextContent(definition.basis);
      expect(
        within(panel).getByRole("link", {
          name: `${definition.link.words} (opens in a new tab)`,
        })
      ).toHaveAttribute("href", definition.link.path);
    }
  );

  it("leaves the bracket estimate to its own button, which opens the audit", async () => {
    await show(SHOWN["bracket-estimate"]);

    expect(
      screen.getByRole("button", { name: "How is this estimated?" })
    ).toBeVisible();
    expect(screen.getAllByRole("button", { name: /^About / })).toHaveLength(2);
  });
});

describe("the targets of the registry", () => {
  it("lead to a word, a method or an article that exists", () => {
    const paths = [...Object.values(en), ...Object.values(fr)].map(
      ({ link }) => link.path
    );

    expect(paths.filter((path) => !ADDRESSES.has(path))).toEqual([]);
    expect(paths).toHaveLength(
      2 * REGISTERED.filter(([, { kind }]) => kind !== "button").length
    );
  });
});
