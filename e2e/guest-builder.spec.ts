import { expect, test } from "@playwright/test";
import { suppressOnboarding } from "./helpers";

test("guest builder reuses its local deck without an API creation request or render loop", async ({
  page,
}) => {
  await suppressOnboarding(page);

  let deckCreationRequests = 0;
  const pageErrors: Error[] = [];
  page.on("pageerror", (error) => pageErrors.push(error));
  await page.route("**/api/decks", async (route) => {
    if (route.request().method() === "POST") {
      deckCreationRequests += 1;
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: "Unauthorized" }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto("/builder/guest");
  await expect(page.getByRole("heading", { name: "Guest Deck" })).toBeVisible();

  await page
    .getByRole("banner")
    .getByRole("button", { name: "New Deck", exact: true })
    .click();

  await expect(page).toHaveURL(/\/builder\/guest$/);
  expect(deckCreationRequests).toBe(0);
  expect(
    pageErrors.some((error) => error.message.includes("Maximum update depth exceeded"))
  ).toBe(false);
});

// CR 903.3 gives a commander to the Commander variants only.
test("a deck switched to Modern is not asked for a commander, and is again back in Commander", async ({
  page,
}) => {
  await suppressOnboarding(page);
  await page.goto("/builder/guest");
  const emptyCommandZone = page.getByText("Search for a commander above");
  const commanderToggle = page.getByRole("button", {
    name: "Commander",
    exact: true,
  });
  const companionToggle = page.getByRole("button", {
    name: "Companion",
    exact: true,
  });
  const format = page.getByRole("combobox", { name: "Format", exact: true });
  // Brackets and the Rule 0 talk are Commander's
  // (https://magic.wizards.com/en/formats/commander, read 2026-12-23).
  const bracketBadge = page.getByText("No bracket data yet", { exact: true });
  const ruleZeroSheet = page.getByRole("button", {
    name: "Rule 0 sheet",
    exact: true,
  });
  await expect(emptyCommandZone).toBeVisible();
  await expect(bracketBadge).toBeVisible();
  await expect(ruleZeroSheet).toBeVisible();
  await commanderToggle.click();

  await format.selectOption("modern");
  await page.getByRole("button", { name: "Switch to Modern" }).click();

  await expect(emptyCommandZone).toHaveCount(0);
  await expect(commanderToggle).toHaveCount(0);
  await expect(companionToggle).toHaveCount(0);
  await expect(bracketBadge).toHaveCount(0);
  await expect(ruleZeroSheet).toHaveCount(0);

  await format.selectOption("commander");
  await page.getByRole("button", { name: "Switch to Commander" }).click();

  await expect(emptyCommandZone).toBeVisible();
  await expect(commanderToggle).toBeVisible();
  await expect(companionToggle).toBeVisible();
  await expect(bracketBadge).toBeVisible();
});
