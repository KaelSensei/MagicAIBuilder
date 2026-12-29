/**
 * Scryfall's dollars and euros in the builder (I-96 slices 2 to 4): the deck's two totals, read
 * when the player opens them, the two amounts on a quick-add result, and the two saved with each
 * card, on its row and in the deck's total. The unit tests check the sums and the failures; this
 * spec proves that the database keeps both amounts, that the builder shows them on a saved deck and
 * that they fit a 360 px phone. Scryfall is answered here, so the amounts are known.
 *
 * @module e2e/deck-prices
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  fixtureCards,
  openDeckInListView,
  showDeckAs,
  suppressOnboarding,
  waitForBuilder,
  showPhoneStatistics,
} from "./helpers";

const PHONE = { width: 360, height: 780 } as const;

const TOTALS = "Total in dollars and euros";

const RING = {
  id: "00000000-0000-4000-8000-000000000961",
  name: "Zzprice Ring of the Long Name",
  mana_cost: "{1}",
  cmc: 1,
  type_line: "Artifact",
  oracle_text: "",
  color_identity: [],
  prices: { usd: "1.50", usd_foil: null, eur: null },
};

/** Prices each printing asked for at USD 2.00 and EUR 1.25, but the first, which has no euros. */
async function answerDeckPrices(page: Page): Promise<void> {
  await page.route(
    "https://api.scryfall.com/cards/collection",
    async (route) => {
      const { identifiers } = route.request().postDataJSON();
      const data = identifiers.map(({ id }: { id: string }, index: number) => ({
        ...RING,
        id,
        prices: { usd: "2.00", eur: index === 0 ? null : "1.25" },
      }));
      await route.fulfill({ json: { object: "list", not_found: [], data } });
    }
  );
}

async function answerCardSearch(page: Page): Promise<void> {
  await page.route("**/api/cache/search**", (route) =>
    route.fulfill({
      json: {
        hit: true,
        data: { object: "list", total_cards: 1, has_more: false, data: [RING] },
      },
    })
  );
}

/** Checks that nothing sticks out of the screen's width. */
async function expectToFitWidth(
  page: Page,
  part: Locator,
  width: number = PHONE.width
): Promise<void> {
  const box = await part.boundingBox();
  if (box === null) throw new Error("The part is hidden.");
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test("the deck's total shows in dollars and in euros, and a missing price is counted", async ({
  page,
  seededDeck,
}, testInfo) => {
  await answerDeckPrices(page);
  const deckId = await seededDeck.create({
    name: "Two Currencies",
    cards: fixtureCards(4),
  });
  await suppressOnboarding(page);
  await page.goto(`/builder/${deckId}`);
  await waitForBuilder(page);

  const button = page.getByRole("button", { name: TOTALS });
  const totals = page.locator("dl").filter({ hasText: "In euros" });
  await button.click();
  await expect(totals).toContainText(/In dollars\s*USD\s8\.00/);
  await expect(totals).toContainText(
    /In euros\s*EUR\s3\.75\s*1 card with no EUR from Scryfall/
  );
  await page
    .getByText("The total value above adds up")
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("totals-desktop.png") });

  await page.setViewportSize(PHONE);
  await showPhoneStatistics(page);
  if ((await button.getAttribute("aria-expanded")) === "false") {
    await button.click();
  }
  await expect(totals).toContainText(/EUR\s3\.75/);
  await button.evaluate((part) => part.scrollIntoView({ block: "center" }));
  await expectToFitWidth(page, totals);
  await page.screenshot({ path: testInfo.outputPath("totals-phone.png") });
});

test("a quick-add result shows its dollars and says it has no euros", async ({
  page,
  seededDeck,
}, testInfo) => {
  await answerCardSearch(page);
  const deckId = await seededDeck.create({ name: "Quick Prices" });
  // A press on the page first: a shortcut sent before React listens is lost.
  await openDeckInListView(page, deckId);

  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Quick add" });
  await palette.getByRole("combobox", { name: "Quick add" }).fill("zzprice");
  const result = palette.getByRole("option", { name: /Zzprice Ring/ });
  await expect(result).toContainText(/USD\s1\.50\s*No EUR/);
  await expect(
    palette.getByText("Prices from Scryfall, not a quote.")
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("quick-add-desktop.png") });

  await page.setViewportSize(PHONE);
  await expect(result).toBeInViewport({ ratio: 1 });
  await expectToFitWidth(page, result);
  await page.screenshot({ path: testInfo.outputPath("quick-add-phone.png") });
});

/** What a deck saved with its two prices says, by the reader's language. */
const SAVED_PRICES = {
  en: {
    prices: "Saved Scryfall prices",
    both: /USD\s1,234\.50\s*EUR\s987\.00/,
    older: /USD\s1\.50\s*No EUR/,
    totalLabel: "Total value",
    total: /USD\s1,237\.50\s*EUR\s987\.00\s*2 cards with no EUR saved/,
    hint: /have none until you change their printing/,
  },
  fr: {
    prices: "Prix Scryfall enregistrés",
    both: /1\s234,50\sUSD\s*987,00\sEUR/,
    older: /1,50\sUSD\s*EUR : aucun/,
    totalLabel: "Valeur totale",
    total:
      /1\s237,50\sUSD\s*987,00\sEUR\s*2 cartes sans prix en EUR enregistré/,
    hint: /tant que vous ne changez pas leur édition/,
  },
} as const;

for (const locale of ["en", "fr"] as const) {
  test(`the row and the total show the saved dollars and euros, or name the missing one (${locale})`, async ({
    page,
    seededDeck,
  }, testInfo) => {
    const words = SAVED_PRICES[locale];
    const [both, older] = fixtureCards(2);
    const deckId = await seededDeck.create({
      name: "Saved Prices",
      cards: [
        { ...both, price: 1234.5, priceEur: 987 },
        // As a card added before the site kept euros.
        { ...older, price: 1.5, quantity: 2 },
      ],
    });
    await suppressOnboarding(page);

    for (const width of [1280, 390, 360]) {
      await test.step(`at ${width} px`, async () => {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(`/${locale}/builder/${deckId}`);
        await showDeckAs(page, "list", locale);

        // The label is for a screen reader: the amounts stand beside it.
        const prices = page
          .getByText(words.prices, { exact: true })
          .locator("..");
        await expect(prices).toHaveCount(2);
        await expect(prices.filter({ hasText: words.both })).toHaveCount(1);
        await expect(prices.filter({ hasText: words.older })).toHaveCount(1);
        await expectToFitWidth(page, prices.first(), width);
        await page.screenshot({
          path: testInfo.outputPath(`row-${locale}-${width}.png`),
        });

        if (width < 768) await showPhoneStatistics(page, locale);
        const label = page.getByText(words.totalLabel, { exact: true });
        const total = label.locator("../..");
        await expect(total).toContainText(words.total);
        await expect(page.getByText(words.hint)).toBeVisible();
        await total.evaluate((part) =>
          part.scrollIntoView({ block: "center" })
        );
        await expectToFitWidth(page, total, width);
        await page.screenshot({
          path: testInfo.outputPath(`total-${locale}-${width}.png`),
        });
      });
    }
  });
}
