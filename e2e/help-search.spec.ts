import { expect, test, type Page } from "@playwright/test";
import { suppressOnboarding } from "./helpers";

/**
 * The help search (I-64 slice 7) on the built app: a visitor types the players'
 * word, reads the definition, and opens the article with the keyboard, in
 * English and in French. The golden set of queries is a unit test
 * (`src/content/help/help-search.test.ts`).
 */
const READERS = [
  {
    language: "English",
    index: "/help",
    results: "Results",
    count: /^\d+ results?$/,
    none: /^No result\./,
    word: "GC",
    term: "Game Changer",
    definition: /dramatically warp a Commander game/,
    typed: "export",
    article: "Export a deck",
    address: /\/help\/export-a-deck$/,
    area: "Getting started",
  },
  {
    language: "French",
    index: "/fr/help",
    results: "Résultats",
    count: /^\d+ résultats?$/,
    none: /^Aucun résultat\./,
    word: "GC",
    term: "Carte à impact (Game Changer)",
    definition: /bouleverser une partie de Commander/,
    // Without its accent, on purpose.
    typed: "edition",
    article: "Choisir l’édition d’une carte",
    address: /\/fr\/help\/choose-a-printing$/,
    area: "Bien commencer",
  },
] as const;

/** Types in the search box, again if the page was not listening yet. */
async function searchFor(
  page: Page,
  query: string,
  outcome: RegExp
): Promise<void> {
  const field = page.getByRole("searchbox");
  await expect(async () => {
    await field.fill("");
    await field.fill(query);
    await expect(page.getByRole("search").getByRole("status")).toHaveText(
      outcome,
      { timeout: 1_000 }
    );
  }).toPass();
}

for (const reader of READERS) {
  test(`a visitor searches the help in ${reader.language}`, async ({
    page,
  }, testInfo) => {
    await suppressOnboarding(page);
    const results = page.getByRole("list", {
      name: reader.results,
      exact: true,
    });

    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(reader.index);
      await searchFor(page, reader.word, reader.count);

      const first = results.getByRole("listitem").first();
      await expect(
        first.getByRole("link", { name: reader.term, exact: true })
      ).toBeVisible();
      await expect(first).toContainText(reader.definition);
      // The list of articles stays under the results.
      await expect(
        page.getByRole("region", { name: reader.area, exact: true })
      ).toBeVisible();
      await page.screenshot({
        path: testInfo.outputPath(
          `help-search-${reader.language}-${width}.png`
        ),
        fullPage: true,
      });

      await searchFor(page, "zzzz", reader.none);
      await expect(results).toBeHidden();
      await page.screenshot({
        path: testInfo.outputPath(
          `help-search-none-${reader.language}-${width}.png`
        ),
      });
    }

    await searchFor(page, reader.typed, reader.count);
    await page.keyboard.press("Tab");
    await expect(
      results.getByRole("link", { name: reader.article, exact: true })
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(reader.address);
  });
}

test("on a phone, the search and its results fit 360 px and are 44 px high to the touch", async ({
  browser,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 360, height: 780 },
  });
  const page = await context.newPage();
  await suppressOnboarding(page);
  await page.goto("/fr/help");
  await searchFor(page, "mulligan", /^\d+ résultats?$/);

  const heights = await page
    .getByRole("search")
    .locator("a, input")
    .evaluateAll((controls) =>
      controls.map((control) => control.getBoundingClientRect().height)
    );
  expect(heights.length).toBeGreaterThan(1);
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
  ).toBeLessThanOrEqual(0);
  await context.close();
});
