import { expect, test } from "@playwright/test";
import { suppressOnboarding } from "./helpers";

/**
 * The methods page (I-34 slice 3) on the built app: a visitor reaches it from
 * the landing page's footer, in English and in French, goes to a figure from
 * its contents, and on to the glossary. The gate's test-mode auth bypass lets
 * every page through, so this spec does not prove the page is public;
 * `public-paths.test.ts` does.
 */
const READERS = [
  {
    language: "English",
    landing: "/",
    page: /\/methods$/,
    link: "Our methods",
    title: "How our figures are computed",
    figure: "Estimated bracket",
    source: "Glossary: bracket",
    word: "Bracket",
  },
  {
    language: "French",
    landing: "/fr",
    page: /\/fr\/methods$/,
    link: "Nos méthodes",
    title: "Comment nos chiffres sont calculés",
    figure: "Bracket estimé",
    source: /^Glossaire\s: bracket$/,
    word: "Catégorie (bracket)",
  },
] as const;

for (const reader of READERS) {
  test(`a visitor finds how a figure is computed in ${reader.language}, and the words behind it`, async ({
    page,
  }) => {
    await suppressOnboarding(page);
    await page.goto(reader.landing);
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: reader.link })
      .click();

    await expect(page).toHaveURL(reader.page);
    await expect(
      page.getByRole("heading", { level: 1, name: reader.title })
    ).toBeVisible();

    await page
      .getByRole("main")
      .getByRole("navigation")
      .getByRole("link", { name: reader.figure })
      .click();
    await expect(page).toHaveURL(/#bracket-estimate$/);
    const figure = page.getByRole("region", { name: reader.figure });
    await expect(figure.getByRole("heading", { level: 2 })).toBeInViewport();

    await figure.getByRole("link", { name: reader.source }).click();
    await expect(page).toHaveURL(/\/help\/glossary#bracket$/);
    await expect(
      page.getByRole("heading", { level: 2, name: reader.word, exact: true })
    ).toBeInViewport();
  });
}

test("only the English page is offered to search engines, until the French is reviewed", async ({
  page,
}) => {
  await page.goto("/methods");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(
    page.locator('link[rel="alternate"][hreflang="fr"]')
  ).toHaveCount(0);

  await page.goto("/fr/methods");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/
  );
});

for (const width of [320, 360]) {
  test(`the methods page fits a ${width} px screen, without a sideways scroll`, async ({
    page,
  }) => {
    await suppressOnboarding(page);
    await page.setViewportSize({ width, height: 780 });
    await page.goto("/fr/methods");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      )
    ).toBeLessThanOrEqual(0);
  });
}

test("the methods page's links are 44 px high on a touch screen", async ({
  browser,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 360, height: 780 },
  });
  const page = await context.newPage();
  await suppressOnboarding(page);
  await page.goto("/fr/methods");

  const links = page.getByRole("main").getByRole("link");
  await expect(links.first()).toBeVisible();
  const heights = await links.evaluateAll((elements) =>
    elements.map((element) => element.getBoundingClientRect().height)
  );

  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  await context.close();
});
