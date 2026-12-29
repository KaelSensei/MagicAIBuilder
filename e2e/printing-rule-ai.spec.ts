/**
 * What the AI proposes follows the player's printing rule and is priced by it (I-57 slice 7). The
 * copilot suggests a card whose usual printing costs $80: the panel shows the price of the
 * printing the rule picks, and the deck gets that printing. The wizard then builds a deck, whose
 * commander costs more than the player's limit, and says so.
 *
 * An account of this test's own. The two AI routes are answered here, as in the other specs: the
 * E2E stack has no stand-in for a model provider, so the routes themselves are covered by their own
 * tests. The rule goes through the real routes and database, and the server asks the Scryfall
 * stand-in, which holds two recorded printings of Grizzly Bears: The Zeta Set (2026), without a
 * price, and Tenth Edition (2007), at $0.22.
 *
 * @module e2e/printing-rule-ai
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

const CARD = "Grizzly Bears";
const ZETA_SET = "6090e321-94c3-4755-b01e-121ea1828fbd";
const TENTH_EDITION = "409f9b88-f03e-40b6-9883-68c14c37c0de";
const COMMANDER = {
  scryfallId: "00000000-0000-4000-8000-000000000957",
  name: "Fixture Commander",
  // The bears are green: a commander without green would have them refused.
  colorIdentity: ["G"],
};

const PHONES = [
  [390, 844],
  [360, 740],
] as const;

/** What the player reads and presses, by language. */
const WORDS = {
  en: {
    path: "",
    analyze: "Analyze Deck",
    rulePicks: "The price of the printing your rule picks",
    buildWithAI: "Build with AI",
    next: "Continue",
    choices: [/^Budget/, /Blue/, /Control Counter/, /Bracket 3/],
    letAIChoose: "Skip and let the AI choose",
    generate: "Generate Deck",
    limit: "Your limit: $50.00 per card",
    over: `1 card costs more in the printing you get: ${COMMANDER.name} ($80.00).`,
    open: "Open the deck",
  },
  fr: {
    path: "/fr",
    analyze: "Analyser le deck",
    rulePicks: "Prix de l’édition choisie par votre règle",
    buildWithAI: "Construire avec l’IA",
    next: "Continuer",
    choices: [/^Budget/, /Bleu/, /Contrôle Contrer/, /\(bracket 3\)/],
    letAIChoose: "Passer et laisser l’IA choisir",
    generate: "Générer le deck",
    limit: /^Votre limite\s:\s50,00\s\$US par carte$/,
    over: /^1 carte coûte plus cher dans l’édition obtenue\s:/,
    open: "Ouvrir le deck",
  },
} as const;
type Locale = keyof typeof WORDS;

const ndjson = (events: readonly object[]) => ({
  contentType: "application/x-ndjson",
  body: events.map((event) => `${JSON.stringify(event)}\n`).join(""),
});

/** The copilot's answer: Grizzly Bears, at the price of its usual printing. */
const SUGGESTION = [
  { type: "analysis", content: "The deck wants creatures.", provider: "mock" },
  {
    type: "suggestion",
    data: {
      name: CARD,
      reason: "A bear for two mana.",
      category: "creature",
      priority: "high",
      evidence: {
        role: "creature",
        synergy: "A bear for two mana.",
        manaValue: 2,
        curve: { position: "near", deckAverage: 2 },
        colorIdentity: ["G"],
        colorCompatible: true,
        formatLegality: { format: "commander", legal: true },
        priceUsd: 80,
        verified: true,
        card: { id: ZETA_SET, name: CARD },
      },
    },
  },
  { type: "done" },
];

/** The wizard's deck: the commander, which only this spec's Scryfall answers know, and the bears. */
const BUILD = [
  { type: "status", step: "thinking", message: "Thinking…" },
  { type: "commander", name: COMMANDER.name },
  { type: "card", name: CARD, category: "creature", quantity: 1 },
  { type: "done", totalCards: 1, source: "ai", corrections: [] },
];

/** What the browser itself asks of Scryfall and of the AI. */
async function stubAnswers(page: Page): Promise<void> {
  const [newest] = GRIZZLY_BEARS_PRINTINGS_RECORDED;
  await page.route("**/api/ai/suggest", (route) =>
    route.fulfill(ndjson(SUGGESTION))
  );
  await page.route("**/api/ai/build", (route) => route.fulfill(ndjson(BUILD)));
  await page.route("https://api.scryfall.com/cards/named**", (route) => {
    const isCard = new URL(route.request().url()).search.includes("Grizzly");
    return route.fulfill({
      json: isCard
        ? newest
        : {
            ...newest,
            id: COMMANDER.scryfallId,
            name: COMMANDER.name,
            type_line: "Legendary Creature — Bear",
            prices: { usd: "80.00" },
          },
    });
  });
  await page.route("https://api.scryfall.com/cards/collection", (route) =>
    route.fulfill({
      json: { object: "list", not_found: [], data: [newest] },
    })
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** The printing and the reason of the bears the server holds. */
async function savedBears(page: Page, deckId: string) {
  const answer = await getThroughApi(page.request, `/api/decks/${deckId}`);
  const deck: unknown = await answer.json();
  if (!isRecord(deck) || !Array.isArray(deck.cards)) return [];
  return deck.cards
    .filter(isRecord)
    .filter(({ name }) => name === CARD)
    .map(({ scryfallId, printingSource }) => ({ scryfallId, printingSource }));
}

/** No page may scroll sideways. */
async function expectNoSidewaysScroll(page: Page): Promise<void> {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth
    )
  ).toBe(true);
}

/** Asks the copilot in the open builder, and pictures its answer at each width. */
async function askCopilot(
  page: Page,
  locale: Locale,
  testInfo: TestInfo
): Promise<void> {
  const words = WORDS[locale];
  await page.getByRole("button", { name: words.analyze }).click();
  const why = page.getByText(words.rulePicks);
  await expect(why).toBeVisible();
  const picture = async (width: number) => {
    await why.evaluate((line) => line.scrollIntoView({ block: "center" }));
    await expectNoSidewaysScroll(page);
    await page.screenshot({
      path: testInfo.outputPath(`suggestion-${locale}-${width}.png`),
      animations: "disabled",
    });
  };
  await picture(1280);
  for (const [width, height] of PHONES) {
    await page.setViewportSize({ width, height });
    if (!(await why.isVisible())) await showPhoneStatistics(page, locale);
    await expect(why).toBeVisible();
    await picture(width);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(why).toBeVisible();
}

/** Builds a deck in the wizard and pictures what it says of the limit; leaves it unopened. */
async function buildDeck(
  page: Page,
  locale: Locale,
  testInfo: TestInfo
): Promise<void> {
  const words = WORDS[locale];
  await page.goto(`${words.path}/decks`);
  await page.getByRole("button", { name: words.buildWithAI }).first().click();
  const wizard = page.getByRole("dialog");
  for (const choice of words.choices) {
    await wizard.getByRole("button", { name: choice }).click();
    await wizard.getByRole("button", { name: words.next, exact: true }).click();
  }
  await wizard.getByRole("button", { name: words.letAIChoose }).click();
  await wizard.getByRole("button", { name: words.generate }).click();

  const limit = wizard.getByText(words.limit);
  await expect(limit).toBeVisible();
  // The bears' usual printing has no price: only the commander is named, so theirs is the rule's.
  await expect(wizard.getByText(words.over)).toBeVisible();
  await expect(wizard.getByRole("button", { name: words.open })).toBeVisible();
  for (const [width, height] of [[1280, 900], ...PHONES] as const) {
    await page.setViewportSize({ width, height });
    await limit.scrollIntoViewIfNeeded();
    await expectNoSidewaysScroll(page);
    await page.screenshot({
      path: testInfo.outputPath(`wizard-${locale}-${width}.png`),
      animations: "disabled",
    });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

test("the AI's cards take the rule's printing, at its price", async ({
  browser,
}, testInfo) => {
  test.setTimeout(180_000);
  const page = await newPlayer(browser, {
    name: "Ines",
    email: `printing-rule-ai-${Date.now()}@test.local`,
    address: "203.0.113.94",
  });
  await suppressOnboarding(page);
  await stubAnswers(page);

  await test.step("they save the original printing as their rule", async () => {
    await page.goto("/settings/printings");
    await page.getByRole("radio", { name: "The original" }).check();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Your rule is saved.")).toBeVisible();
  });

  const deckId = await createDeckThroughApi(page.request, "Printing rule, AI");
  await addCardsThroughApi(page.request, deckId, [
    { ...COMMANDER, category: "commander", isCommander: true },
  ]);

  await test.step("a suggestion shows the price of the rule's printing, and gives it", async () => {
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    await askCopilot(page, "en", testInfo);
    await expect(page.getByText("$0.22", { exact: true })).toBeVisible();
    await expect(page.getByText("$80.00", { exact: true })).toHaveCount(0);

    await page
      .getByRole("button", { name: `Add ${CARD}`, exact: true })
      .click();
    await page.getByRole("button", { name: "Apply changes" }).click();
    await expect
      .poll(() => savedBears(page, deckId))
      .toEqual([{ scryfallId: TENTH_EDITION, printingSource: "rule" }]);
  });

  await test.step("the wizard names the card over the limit", async () => {
    await buildDeck(page, "en", testInfo);
  });

  await test.step("in French too", async () => {
    // Another deck: the first one holds the bears now, so they would be refused.
    const frenchDeckId = await createDeckThroughApi(
      page.request,
      "Printing rule, AI, in French"
    );
    await addCardsThroughApi(page.request, frenchDeckId, [
      { ...COMMANDER, category: "commander", isCommander: true },
    ]);
    await page.goto(`/fr/builder/${frenchDeckId}`);
    // The back link's name is in English in `waitForBuilder`.
    await expect(
      page.getByRole("button", { name: WORDS.fr.analyze })
    ).toBeEnabled();
    await askCopilot(page, "fr", testInfo);
  });

  // French last: the site keeps the language of the last page, so "/decks" would then open in French.
  await test.step("and so does the wizard in French", async () => {
    await buildDeck(page, "fr", testInfo);
  });

  await test.step("the deck it built holds the rule's printing", async () => {
    await page.getByRole("button", { name: WORDS.fr.open }).click();
    await page.waitForURL(/\/builder\/[^/]+$/);
    const builtId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
    await expect
      .poll(() => savedBears(page, builtId))
      .toEqual([{ scryfallId: TENTH_EDITION, printingSource: "rule" }]);
  });

  await page.context().close();
});
