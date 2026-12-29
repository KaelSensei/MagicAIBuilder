/**
 * A card the AI suggests and the site's own check refuses is shown as refused, with its rule, and
 * cannot be added (I-02 slice 4). The copilot proposes four cards to a mono-green deck: one off its
 * colours, one that fits, one that is banned and one that does not exist. The player adds the one
 * that fits, and the panel then says that the deck already holds it.
 *
 * An account of this test's own. The AI route is answered here, as in `printing-rule-ai.spec.ts`:
 * the E2E stack has no stand-in for a model provider, so what the route says of each card is
 * covered by its own tests. The verdict on the deck, the adding and the saving are the real ones.
 *
 * @module e2e/rejected-suggestions
 */
import type { Page, TestInfo } from "@playwright/test";
import { GRIZZLY_BEARS_PRINTINGS_RECORDED } from "@/lib/scryfall/fixtures/e2e-stand-in-v1";
import { expect, test } from "./fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  getThroughApi,
  showPhoneStatistics,
  suppressOnboarding,
  waitForBuilder,
} from "./helpers";
import { newPlayer } from "./new-player";

const FITS = "Grizzly Bears";
const INVENTED = "Bear of the Council of Endless Summers";
const COMMANDER = {
  scryfallId: "00000000-0000-4000-8000-000000000958",
  name: "Fixture Commander",
  typeLine: "Legendary Creature — Bear",
  colorIdentity: ["G"],
};

const PHONES = [
  [390, 844],
  [360, 740],
] as const;

/** What the player reads and presses, by language. */
const WORDS = {
  en: {
    analyze: "Analyze Deck",
    refused: "Refused by the site’s check",
    offColour: "Outside commander color identity",
    banned: "Banned in Commander",
    unknown: "No card has this name",
  },
  fr: {
    analyze: "Analyser le deck",
    refused: "Refusées par la vérification du site",
    offColour: "Hors identité couleur du commandant",
    banned: "Bannie en Commander",
    unknown: "Aucune carte ne porte ce nom",
  },
} as const;
type Locale = keyof typeof WORDS;

/** One suggestion as the route streams it, with what differs from a legal green card. */
const suggestion = (name: string, evidence: object = {}) => ({
  type: "suggestion",
  data: {
    name,
    reason: "It helps the bears.",
    category: "creature",
    priority: "high",
    evidence: {
      role: "creature",
      synergy: "It helps the bears.",
      manaValue: 2,
      curve: { position: "near", deckAverage: 2 },
      colorIdentity: ["G"],
      colorCompatible: true,
      formatLegality: { format: "commander", legal: true },
      priceUsd: 1,
      verified: true,
      card: { id: "6090e321-94c3-4755-b01e-121ea1828fbd", name },
      ...evidence,
    },
  },
});

const ANSWER = [
  { type: "analysis", content: "The deck wants creatures.", provider: "mock" },
  suggestion("Shock", { colorIdentity: ["R"], colorCompatible: false }),
  suggestion(FITS),
  suggestion("Channel", {
    formatLegality: { format: "commander", legal: false },
    legalityProblem: { reason: "banned" },
  }),
  suggestion(INVENTED, {
    manaValue: null,
    curve: null,
    colorIdentity: [],
    colorCompatible: null,
    formatLegality: null,
    priceUsd: null,
    verified: false,
    unknownName: true,
    card: undefined,
  }),
  { type: "done" },
];

/** What the browser itself asks of the AI, and of Scryfall for the card it adds. */
async function stubAnswers(page: Page): Promise<void> {
  const [bears] = GRIZZLY_BEARS_PRINTINGS_RECORDED;
  await page.route("**/api/ai/suggest", (route) =>
    route.fulfill({
      contentType: "application/x-ndjson",
      body: ANSWER.map((event) => `${JSON.stringify(event)}\n`).join(""),
    })
  );
  await page.route("https://api.scryfall.com/cards/named**", (route) =>
    route.fulfill({ json: bears })
  );
  await page.route("https://api.scryfall.com/cards/collection", (route) =>
    route.fulfill({
      json: { object: "list", not_found: [], data: [bears] },
    })
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** The names of the cards the server holds in the deck. */
async function savedNames(page: Page, deckId: string): Promise<unknown[]> {
  const answer = await getThroughApi(page.request, `/api/decks/${deckId}`);
  const deck: unknown = await answer.json();
  if (!isRecord(deck) || !Array.isArray(deck.cards)) return [];
  return deck.cards.filter(isRecord).map(({ name }) => name);
}

/** Asks the copilot, reads each refusal, and pictures them at each width. */
async function askCopilot(
  page: Page,
  locale: Locale,
  testInfo: TestInfo
): Promise<void> {
  const words = WORDS[locale];
  await page.getByRole("button", { name: words.analyze }).click();
  const refused = page.getByRole("region", { name: words.refused });
  await expect(refused).toBeVisible();
  for (const text of [
    "Shock",
    words.offColour,
    "Channel",
    words.banned,
    INVENTED,
    words.unknown,
  ]) {
    await expect(refused.getByText(text, { exact: true })).toBeVisible();
  }
  // Nothing in it can be added: none of these cards has an alternative.
  await expect(refused.getByRole("button")).toHaveCount(0);

  for (const [width, height] of [[1280, 900], ...PHONES] as const) {
    await page.setViewportSize({ width, height });
    if (!(await refused.isVisible())) await showPhoneStatistics(page, locale);
    await expect(refused).toBeVisible();
    await refused.evaluate((part) => part.scrollIntoView({ block: "center" }));
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth
      )
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`refused-${locale}-${width}.png`),
      animations: "disabled",
    });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(refused).toBeVisible();
}

test("a card the AI suggests against the rules is shown as refused, and cannot be added", async ({
  browser,
}, testInfo) => {
  test.setTimeout(120_000);
  const page = await newPlayer(browser, {
    name: "Rosa",
    email: `rejected-suggestions-${Date.now()}@test.local`,
    address: "203.0.113.95",
  });
  await suppressOnboarding(page);
  await stubAnswers(page);
  const deckId = await createDeckThroughApi(page.request, "Rejected");
  await addCardsThroughApi(page.request, deckId, [
    { ...COMMANDER, category: "commander", isCommander: true },
  ]);

  await test.step("each refused card is named with its rule, after the one that fits", async () => {
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    await askCopilot(page, "en", testInfo);
    await expect(
      page.getByText("+1 · 3 refused", { exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Add Shock", exact: true })
    ).toHaveCount(0);
  });

  await test.step("only the card that fits joins the deck, which then holds it", async () => {
    await page
      .getByRole("button", { name: `Add ${FITS}`, exact: true })
      .click();
    await page.getByRole("button", { name: "Apply changes" }).click();
    await expect
      .poll(async () => (await savedNames(page, deckId)).toSorted())
      .toEqual([COMMANDER.name, FITS]);
    await expect(
      page
        .getByRole("region", { name: WORDS.en.refused })
        .getByText("Already in the deck, which can hold 1 copy")
    ).toBeVisible();
  });

  // French last: the site keeps the language of the last page.
  await test.step("in French, a deck that holds the card has nothing left to add", async () => {
    await page.goto(`/fr/builder/${deckId}`);
    // The back link's name is in English in `waitForBuilder`.
    await expect(
      page.getByRole("button", { name: WORDS.fr.analyze })
    ).toBeEnabled();
    await askCopilot(page, "fr", testInfo);
    await expect(
      page.getByText(
        "Aucune des cartes suggérées ne peut être ajoutée à ce deck."
      )
    ).toBeVisible();
  });

  await page.context().close();
});
