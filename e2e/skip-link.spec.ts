/**
 * Past the header with one key, and no movement for a player who asked for
 * none (I-24 bundle 6; WCAG 2.4.1, 1.3.1 and 2.3.3).
 *
 * jsdom neither follows a fragment link nor computes the stylesheet, so this
 * is where both are proven: that Tab goes on from the page's content after the
 * skip link, and that no element of the builder animates or slides under
 * `prefers-reduced-motion`.
 *
 * @module e2e/skip-link
 */
import { expect, test, type Page } from "@playwright/test";
import { suppressOnboarding, waitForBuilder } from "./helpers";

/** One page per kind of shell: landing, account, library, reference and the builder. */
const PAGES = [
  { path: "/", link: "Skip to content" },
  { path: "/fr", link: "Aller au contenu" },
  { path: "/auth/signin", link: "Skip to content" },
  { path: "/decks", link: "Skip to content" },
  { path: "/rules/game-changers", link: "Skip to content" },
  { path: "/builder/guest", link: "Skip to content" },
] as const;

/** Opens a page and waits until its content is there and its scripts have run. */
async function openPage(page: Page, path: string): Promise<void> {
  await suppressOnboarding(page);
  await page.goto(path);
  if (path.startsWith("/builder/")) await waitForBuilder(page);
  await expect(page.getByRole("main")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

for (const { path, link } of PAGES) {
  test(`${path}: the first Tab shows a link that leads past the header`, async ({
    page,
  }) => {
    await openPage(page, path);
    const skipLink = page.getByRole("link", { name: link, exact: true });

    await page.keyboard.press("Tab");

    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeInViewport({ ratio: 1 });
    // Taller than the 24 px of WCAG 2.2 SC 2.5.8, where the hidden link is 1 px.
    expect((await skipLink.boundingBox())?.height).toBeGreaterThanOrEqual(24);

    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");

    await expect(page.getByRole("main").locator(":focus")).toHaveCount(1);
    // Out of sight again: the 1 px box of `sr-only`.
    expect((await skipLink.boundingBox())?.height).toBeLessThanOrEqual(1);
  });
}

test("the builder neither animates nor slides for a player whose device asks for less motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPage(page, "/builder/guest");

  const moving = await page.evaluate(() => {
    const canMove = /\b(all|transform|translate|scale|rotate|width|height)\b/;
    return [...document.body.querySelectorAll("*")].flatMap((element) => {
      const { animationName, transitionDuration, transitionProperty } =
        getComputedStyle(element);
      const slides =
        canMove.test(transitionProperty) && transitionDuration !== "0s";
      return animationName !== "none" || slides
        ? [`${element.tagName} ${animationName} ${transitionProperty}`]
        : [];
    });
  });

  expect(moving).toEqual([]);
});
