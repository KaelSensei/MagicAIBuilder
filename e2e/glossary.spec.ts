import { expect, test } from "@playwright/test";
import { suppressOnboarding } from "./helpers";

/**
 * The glossary (I-64 slice 2) on the built app: a visitor reaches it from the
 * landing page's footer, in English and in French, filters it, and opens a
 * rule it cites. The gate's test-mode auth bypass lets every page through, so
 * this spec does not prove the page is public; `public-paths.test.ts` does.
 */
const READERS = [
  {
    language: "English",
    landing: "/",
    page: /\/help\/glossary$/,
    title: "Glossary",
    typed: "colour",
    found: "Color identity",
    hidden: "Proxy",
    rule: "Rule 903.4",
  },
  {
    language: "French",
    landing: "/fr",
    page: /\/fr\/help\/glossary$/,
    title: "Glossaire",
    typed: "identite",
    found: "Identité couleur",
    hidden: "Proxy",
    rule: "Règle 903.4",
  },
] as const;

for (const reader of READERS) {
  test(`a visitor finds a word of the glossary in ${reader.language}, and the rule behind it`, async ({
    page,
  }) => {
    await suppressOnboarding(page);
    await page.goto(reader.landing);
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: reader.title })
      .click();

    await expect(page).toHaveURL(reader.page);
    await expect(
      page.getByRole("heading", { level: 1, name: reader.title })
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: reader.hidden })
    ).toBeVisible();

    await page.getByRole("searchbox").fill(reader.typed);
    await expect(
      page.getByRole("region", { name: reader.hidden })
    ).toBeHidden();
    await page
      .getByRole("region", { name: reader.found })
      .getByRole("link", { name: reader.rule })
      .click();

    await expect(page).toHaveURL(/rule=903\.4#rule-903-4$/);
    await expect(page.locator("#rule-903-4")).toBeInViewport();
  });
}

test("an address with an anchor opens the glossary at its word", async ({
  page,
}) => {
  await suppressOnboarding(page);
  await page.goto("/fr/help/glossary#singleton");

  await expect(
    page.getByRole("heading", { level: 2, name: "Singleton" })
  ).toBeInViewport();
});

for (const width of [320, 360]) {
  test(`the glossary fits a ${width} px screen, without a sideways scroll`, async ({
    page,
  }) => {
    await suppressOnboarding(page);
    await page.setViewportSize({ width, height: 780 });
    await page.goto("/fr/help/glossary");
    await expect(
      page.getByRole("heading", { level: 1, name: "Glossaire" })
    ).toBeVisible();

    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      )
    ).toBeLessThanOrEqual(0);
  });
}

test("the glossary's controls are 44 px high on a touch screen", async ({
  browser,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 360, height: 780 },
  });
  const page = await context.newPage();
  await suppressOnboarding(page);
  await page.goto("/fr/help/glossary");

  const controls = page
    .getByRole("main")
    .locator("a, input")
    .filter({ visible: true });
  await expect(page.getByRole("searchbox")).toBeVisible();
  const heights = await controls.evaluateAll((elements) =>
    elements.map((element) => element.getBoundingClientRect().height)
  );

  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  await context.close();
});
