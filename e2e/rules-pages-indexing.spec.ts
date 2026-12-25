import type { Locator } from "@playwright/test";
import { test, expect } from "./fixtures";
import { suppressOnboarding } from "./helpers";

/**
 * What a crawler reads in the `<head>` of the two rules pages, on the built
 * app (I-34 slice 2). The Game Changers page is offered to search engines with
 * its canonical address and its English, French and default versions (I-34
 * 5.2), and the sitemap lists it with the same versions (I-34 4.1). The
 * Comprehensive Rules page reproduces Wizards' text verbatim, so it stays
 * public but carries `noindex` and no canonical address.
 */

const GAME_CHANGERS_PATH = /\/rules\/game-changers$/;
const FRENCH_PREFIX = /\/fr\//;

/** The link points at the English page, served from the root. */
async function expectEnglishAddress(link: Locator): Promise<void> {
  await expect(link).toHaveAttribute("href", GAME_CHANGERS_PATH);
  await expect(link).not.toHaveAttribute("href", FRENCH_PREFIX);
}

/** The link points at the French page, served under `/fr`. */
async function expectFrenchAddress(link: Locator): Promise<void> {
  await expect(link).toHaveAttribute("href", /\/fr\/rules\/game-changers$/);
}

test.describe("Rules pages — what search engines are offered", () => {
  test.beforeEach(async ({ page }) => {
    await suppressOnboarding(page);
  });

  test("the Game Changers page names its canonical address and its English, French and default versions", async ({
    page,
  }) => {
    await page.goto("/fr/rules/game-changers");

    await expectFrenchAddress(page.locator('link[rel="canonical"]'));
    await expectEnglishAddress(
      page.locator('link[rel="alternate"][hreflang="en"]')
    );
    await expectFrenchAddress(
      page.locator('link[rel="alternate"][hreflang="fr"]')
    );
    await expectEnglishAddress(
      page.locator('link[rel="alternate"][hreflang="x-default"]')
    );
    await expect(
      page.locator('meta[name="robots"][content*="noindex"]')
    ).toHaveCount(0);
  });

  test("the Game Changers page arrives with its content in the HTML, not after its JavaScript", async ({
    request,
  }) => {
    const response = await request.get("/fr/rules/game-changers?page=1");

    // Reading the address with `useSearchParams` empties the prerendered page:
    // its card images then wait for the JavaScript to run.
    expect(await response.text()).toContain('type="search"');
  });

  test("the sitemap lists the Game Changers page with its English, French and default versions, and no date", async ({
    request,
  }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.status()).toBe(200);

    // One `<url>` block per page; the Game Changers one, or "" when missing.
    const entry =
      (await response.text())
        .split("<url>")
        .find((block) => block.includes("/rules/game-changers</loc>")) ?? "";

    expect(entry).toMatch(
      /hreflang="en" href="https?:\/\/[^/"]+\/rules\/game-changers"/
    );
    expect(entry).toMatch(
      /hreflang="fr" href="https?:\/\/[^/"]+\/fr\/rules\/game-changers"/
    );
    expect(entry).toMatch(
      /hreflang="x-default" href="https?:\/\/[^/"]+\/rules\/game-changers"/
    );
    // Its lists are read live from Scryfall, so no stored date covers them.
    expect(entry).not.toContain("<lastmod>");
  });

  test("the Comprehensive Rules page asks search engines not to index it, and names no canonical address", async ({
    page,
  }) => {
    await page.goto("/rules/comprehensive");

    await expect(
      page.locator('meta[name="robots"][content*="noindex"]').first()
    ).toBeAttached();
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });
});
