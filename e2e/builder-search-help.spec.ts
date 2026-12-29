/**
 * The help row of the builder's card search (I-64 slice 10), on the built app:
 * a player who types a word the site explains sees "Help: {term}" above the
 * cards, and the search stays the same.
 *
 * Which words count is a unit test (`src/lib/help/term-named.test.ts`). This
 * spec proves what only a browser shows: the row arrives on demand, the first
 * card and the keyboard are where they were, and it fits a phone. The card
 * search is answered here. It takes pictures at 1280, 390 and 360 px, in
 * English and French.
 *
 * @module e2e/builder-search-help
 */
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { suppressOnboarding } from "./helpers";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { setTouchScreen } from "./touch-screen";

const TOUCH_TARGET = 44;
const DESKTOP = { width: 1280, height: 800 } as const;
const VIEWPORTS = [
  DESKTOP,
  { width: 390, height: 844 },
  { width: 360, height: 780 },
] as const;
const INDEX = /\/help\/search-index\.json$/;

const READERS = [
  {
    locale: "en",
    builder: "/builder/guest",
    openSearch: "Search",
    word: "GC",
    help: /^Help: Game Changer /,
    address: "/help/glossary#game-changer",
    card: "Choose a printing of Zzhelp Ring",
  },
  {
    locale: "fr",
    builder: "/fr/builder/guest",
    openSearch: "Recherche",
    // Without its accent, on purpose.
    word: "categorie",
    help: /^Aide\s: Catégorie \(bracket\)/,
    address: "/fr/help/glossary#bracket",
    card: "Choisir l’édition de Zzhelp Ring",
  },
] as const;

const card = (id: number, name: string) => ({
  id: `00000000-0000-4000-8000-00000000097${id}`,
  name,
  mana_cost: "{1}",
  cmc: 1,
  type_line: "Artifact",
  oracle_text: "",
  color_identity: [],
  prices: { usd: "1.50", usd_foil: null, eur: null },
});
const CARDS = [card(1, "Zzhelp Ring"), card(2, "Zzhelp Orb")];

/** Answers every card search with the same two cards, and keeps the queries. */
async function answerCardSearch(page: Page): Promise<string[]> {
  const queries: string[] = [];
  await page.route("**/api/cache/search**", async (route) => {
    const query = new URL(route.request().url()).searchParams.get("query");
    queries.push(query ?? "");
    await route.fulfill({
      json: {
        hit: true,
        data: {
          object: "list",
          total_cards: CARDS.length,
          has_more: false,
          data: CARDS,
        },
      },
    });
  });
  return queries;
}

for (const reader of READERS) {
  test(`a word the site explains brings its help above the cards: ${reader.locale}`, async ({
    page,
  }, testInfo) => {
    const queries = await answerCardSearch(page);
    const indexes: string[] = [];
    page.on("request", (request) => {
      if (INDEX.test(request.url())) indexes.push(request.url());
    });
    await suppressOnboarding(page);
    await page.setViewportSize(DESKTOP);
    await page.goto(reader.builder);
    const field = page.getByTestId("search-input");
    await expect(field).toBeVisible();

    const row = page.getByRole("link", { name: reader.help });
    const first = page.getByRole("button", { name: reader.card, exact: true });
    // Typed again if the page was not listening yet.
    await expect(async () => {
      await field.fill("");
      await field.fill(reader.word);
      await expect(row).toBeVisible({ timeout: 3_000 });
    }).toPass();
    await expect(first).toBeVisible();

    await expect(field).toBeFocused();
    await expect(row).toHaveAttribute("href", reader.address);
    await expect(row).toHaveAttribute("target", "_blank");
    expect(indexes).toHaveLength(1);
    // The word is searched as any other, and the help is in no query.
    expect(
      queries.filter((query) => query.includes(`name:/${reader.word}/`))
    ).not.toEqual([]);
    expect(queries.filter((query) => /help/i.test(query))).toEqual([]);

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      if (viewport.width < 768 && !(await row.isVisible())) {
        await page
          .getByRole("button", { name: reader.openSearch, exact: true })
          .click();
      }
      await expect(row).toBeVisible();
      await expectNoHorizontalScroll(page);
      const [rowBox, cardBox] = [
        await row.boundingBox(),
        await first.boundingBox(),
      ];
      if (!rowBox || !cardBox) throw new Error("not on screen");
      expect(rowBox.y + rowBox.height).toBeLessThanOrEqual(cardBox.y);
      await page.screenshot({
        path: testInfo.outputPath(
          `builder-search-help-${reader.locale}-${viewport.width}.png`
        ),
        animations: "disabled",
      });
    }

    await setTouchScreen(page, true);
    expect((await row.boundingBox())?.height).toBeGreaterThanOrEqual(
      TOUCH_TARGET
    );
    await setTouchScreen(page, false);

    // A card's name brings the cards alone.
    await field.fill("Zzhelp");
    await expect(row).toBeHidden();
    await expect(first).toBeVisible();
  });
}

test("the builder opens without the help index", async ({ page }) => {
  await answerCardSearch(page);
  const indexes: string[] = [];
  page.on("request", (request) => {
    if (INDEX.test(request.url())) indexes.push(request.url());
  });
  await suppressOnboarding(page);
  await page.goto("/builder/guest");
  await expect(page.getByTestId("search-input")).toBeVisible();
  await page.waitForLoadState("networkidle");

  expect(indexes).toEqual([]);
});
