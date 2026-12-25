/**
 * Scryfall's dollars and euros in the builder (I-96 slices 2 and 3): the deck's two totals, read
 * when the player opens them, and the two amounts on a quick-add result. The unit tests check the
 * sums and the failures; this spec proves that the builder mounts both on a saved deck and that
 * they fit a 360 px phone. Scryfall is answered here, so the amounts are known.
 *
 * @module e2e/deck-prices
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  fixtureCards,
  openDeckInListView,
  suppressOnboarding,
  waitForBuilder,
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

/** Checks that nothing sticks out of the phone's width. */
async function expectToFitPhone(page: Page, part: Locator): Promise<void> {
  const box = await part.boundingBox();
  if (box === null) throw new Error("The part is hidden.");
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width);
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
  await page.getByRole("button", { name: "Stats", exact: true }).click();
  if ((await button.getAttribute("aria-expanded")) === "false") {
    await button.click();
  }
  await expect(totals).toContainText(/EUR\s3\.75/);
  await button.evaluate((part) => part.scrollIntoView({ block: "center" }));
  await expectToFitPhone(page, totals);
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
  await expectToFitPhone(page, result);
  await page.screenshot({ path: testInfo.outputPath("quick-add-phone.png") });
});
