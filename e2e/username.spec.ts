/**
 * A player chooses their username and finds their public page, in French, as a
 * first-time player does: until 2026-12-26 "Profil" opened a page that did not
 * exist, and no screen let them choose the username their page needs.
 *
 * An account of this test's own, so the shared player keeps the username the
 * other specs give them. Captures are saved with the test's results.
 *
 * @module e2e/username
 */
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { createDeckThroughApi, publishDeckThroughApi } from "./helpers";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

const DESKTOP = { width: 1280, height: 800 } as const;
const NARROW_PHONE = { width: 360, height: 780 } as const;
const DECK_NAME = "Les anges de Giada";

/** Opens "Profil" from the account menu of the page's header. */
async function openProfile(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Menu utilisateur" }).click();
  await page.getByRole("link", { name: "Profil", exact: true }).click();
}

test("a player without a username is led to choose one, then finds their page", async ({
  browser,
}, testInfo) => {
  const run = Date.now();
  const username = `giada-${run}`;
  const page = await newPlayer(browser, {
    name: "Camille",
    email: `camille-${run}@test.local`,
    address: "203.0.113.20",
  });
  const capture = async (name: string) => {
    const shot = (width: number) =>
      page.screenshot({
        path: testInfo.outputPath(`${name}-${width}.png`),
        animations: "disabled",
      });
    await shot(1280);
    await page.setViewportSize(NARROW_PHONE);
    await expectNoHorizontalScroll(page);
    await shot(360);
    await page.setViewportSize(DESKTOP);
  };
  await page.setViewportSize(DESKTOP);

  // "Profil" leads to the place where the username is chosen, never to a 404.
  await page.goto("/fr/decks");
  await openProfile(page);
  await expect(page).toHaveURL(/\/fr\/settings\/account#username$/);
  const field = page.getByRole("textbox", { name: "Votre nom d’utilisateur" });
  await expect(field).toBeInViewport();

  // So does the public deck's notice, which leaves the deck name readable.
  const deckId = await createDeckThroughApi(page.request, DECK_NAME);
  await publishDeckThroughApi(page.request, deckId);
  await page.goto(`/fr/builder/${deckId}`);
  const choose = page.getByRole("link", {
    name: "Choisir un nom d’utilisateur",
  });
  await expect(choose).toBeVisible();
  const deckName = page.getByRole("heading", { level: 1 }).getByText(DECK_NAME);
  const nameWidth = (await deckName.boundingBox())?.width ?? 0;
  expect(nameWidth).toBeGreaterThan(90);
  await page.screenshot({
    path: testInfo.outputPath("1-public-deck-1280.png"),
    animations: "disabled",
  });
  await choose.click();
  await expect(page).toHaveURL(/\/fr\/settings\/account#username$/);

  await field.fill("Giada !");
  await field.press("Enter");
  await expect(
    page.getByText(/^Seulement des lettres sans accent/)
  ).toBeVisible();
  await capture("2-refused");

  await field.fill(username.toUpperCase());
  await field.press("Enter");
  await expect(
    page.getByText(`Votre nom d’utilisateur est ${username}.`)
  ).toBeVisible();
  await capture("3-chosen");

  // "Profil" now opens the player's public page, with the deck on it.
  await openProfile(page);
  await expect(page).toHaveURL(new RegExp(`/fr/u/${username}$`));
  await expect(page.getByText(DECK_NAME).first()).toBeVisible();
  await capture("4-profile");

  await page.goto(`/fr/builder/${deckId}`);
  await expect(page.getByRole("link", { name: "Voir" })).toBeVisible();
  await expect(choose).toHaveCount(0);

  // A wrong address, signed in: the site's own 404, in French.
  const wrong = await page.goto("/fr/collectoin");
  expect(wrong?.status()).toBe(404);
  await capture("5-wrong-address");
});
