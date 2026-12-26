import { expect, test } from "@playwright/test";
import { suppressOnboarding } from "./helpers";

/**
 * The release notes (I-52 slice 6) on the built app: a visitor reaches them
 * from the landing page's footer, in English and in French, filters them, and
 * finds the feed the page announces. The gate's test-mode auth bypass lets
 * every page through, so this spec does not prove the page is public;
 * `public-paths.test.ts` does.
 */
const READERS = [
  {
    language: "English",
    landing: "/",
    page: /\/whats-new$/,
    title: "What’s new",
    day: "December 25, 2026",
    fixed: "Fixed",
    feedLink: "Follow with a feed reader (Atom)",
    feedLanguage: "en",
  },
  {
    language: "French",
    landing: "/fr",
    page: /\/fr\/whats-new$/,
    title: "Nouveautés",
    day: "25 décembre 2026",
    fixed: "Corrigé",
    feedLink: "Suivre dans un lecteur de flux (Atom)",
    feedLanguage: "fr",
  },
] as const;

for (const reader of READERS) {
  test(`a visitor reads what each version brought in ${reader.language}, and its feed`, async ({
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
      page.getByRole("region", { name: "Version 0.2.0" })
    ).toContainText(reader.day);
    await expect(
      page.getByRole("region", { name: "Version 0.1.0" })
    ).toBeVisible();

    // The first version had nothing to fix, so the filter leaves it out.
    await page.getByRole("button", { name: reader.fixed }).click();
    await expect(
      page.getByRole("region", { name: "Version 0.1.0" })
    ).toBeHidden();
    await expect(
      page.getByRole("region", { name: "Version 0.2.0" })
    ).toBeVisible();

    // The address the page announces to feed readers is the one it links.
    const feedPath = `/whats-new/feed.xml?locale=${reader.feedLanguage}`;
    await expect(
      page.getByRole("link", { name: reader.feedLink })
    ).toHaveAttribute("href", feedPath);
    await expect(
      page.locator(
        `link[rel="alternate"][type="application/atom+xml"][href$="${feedPath}"]`
      )
    ).toHaveCount(1);

    const feed = await page.request.get(feedPath);
    expect(feed.status()).toBe(200);
    expect(feed.headers()["content-type"]).toContain("application/atom+xml");
    expect(await feed.text()).toContain(
      `<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${reader.feedLanguage}">`
    );
  });
}

test("the release notes fit a phone, without a sideways scroll", async ({
  page,
}) => {
  await suppressOnboarding(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/fr/whats-new");
  await expect(
    page.getByRole("heading", { level: 1, name: "Nouveautés" })
  ).toBeVisible();

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
  ).toBeLessThanOrEqual(0);
});
