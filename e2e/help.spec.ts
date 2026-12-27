import { expect, test, type Page } from "@playwright/test";
import { suppressOnboarding } from "./helpers";

/**
 * The help centre (I-64 slices 3 and 5) on the built app: a visitor reaches the index
 * from the landing page's footer and opens an article, with the keyboard, in
 * English and in French. The gate's test-mode auth bypass lets every page
 * through, so this spec does not prove the pages are public;
 * `public-paths.test.ts` does.
 */
const READERS = [
  {
    language: "English",
    landing: "/",
    index: "/help",
    help: "Help",
    article: "Share a deck",
    section: "Send a link",
    copyLink: "Copy link",
    mulligan: "When is the first mulligan free?",
    account: "Your account",
    isIndexed: true,
  },
  {
    language: "French",
    landing: "/fr",
    index: "/fr/help",
    help: "Aide",
    article: "Partager un deck",
    section: "Envoyer un lien",
    copyLink: "Copier le lien",
    mulligan: /^Quand le premier mulligan est-il gratuit\s\?$/,
    account: "Votre compte",
    // Until the owner has read the French (I-34 requirement 5.3).
    isIndexed: false,
  },
] as const;

/** Follows a link of the page with the keyboard alone. */
async function followWithKeyboard(page: Page, name: string): Promise<void> {
  const link = page.getByRole("main").getByRole("link", { name, exact: true });
  await page.getByRole("heading", { level: 1 }).waitFor();
  for (let presses = 0; presses < 60; presses += 1) {
    if (await link.evaluate((element) => element === document.activeElement)) {
      await page.keyboard.press("Enter");
      return;
    }
    await page.keyboard.press("Tab");
  }
  throw new Error(`Tab never reached the link "${name}"`);
}

for (const reader of READERS) {
  test(`a visitor reads a help article in ${reader.language}, with the keyboard`, async ({
    page,
  }, testInfo) => {
    await suppressOnboarding(page);
    await page.goto(reader.landing);
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: reader.help, exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`${reader.index}$`));

    await followWithKeyboard(page, reader.article);

    await expect(page).toHaveURL(new RegExp(`${reader.index}/share-a-deck$`));
    await expect(
      page.getByRole("heading", { level: 1, name: reader.article })
    ).toBeVisible();
    await expect(
      page
        .getByRole("region", { name: reader.section })
        .getByText(reader.copyLink)
    ).toBeVisible();
    await expect(
      page.locator('meta[name="robots"][content*="noindex"]')
    ).toHaveCount(reader.isIndexed ? 0 : 1);

    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      for (const [name, path, title] of [
        ["index", reader.index, reader.help],
        ["mulligan", `${reader.index}/free-mulligan`, reader.mulligan],
        ["account", `${reader.index}/your-account`, reader.account],
      ] as const) {
        await page.goto(path);
        await expect(
          page.getByRole("heading", { level: 1, name: title })
        ).toBeVisible();
        await page.screenshot({
          path: testInfo.outputPath(
            `help-${name}-${reader.language}-${width}.png`
          ),
          fullPage: true,
        });
      }
    }
  });
}

test("an article can be read without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/help/import-a-deck");

  await expect(
    page.getByRole("heading", { level: 2, name: "Paste a list" })
  ).toBeVisible();
  await expect(page.getByText("Archidekt", { exact: true })).toBeVisible();
  await context.close();
});

test("an address with an anchor opens the article at its section", async ({
  page,
}) => {
  await suppressOnboarding(page);
  await page.goto("/fr/help/share-a-deck#without-an-account");

  await expect(
    page.getByRole("heading", { level: 2, name: "Sans compte" })
  ).toBeInViewport();
});

test("an article the help centre does not have is not found", async ({
  page,
}) => {
  const response = await page.goto("/help/no-such-article");

  expect(response?.status()).toBe(404);
});

for (const path of [
  "/fr/help",
  "/fr/help/import-a-deck",
  "/fr/help/export-a-deck",
  "/fr/help/your-account",
]) {
  test(`${path} fits a 320 px screen, without a sideways scroll`, async ({
    page,
  }) => {
    await suppressOnboarding(page);
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      )
    ).toBeLessThanOrEqual(0);
  });
}
