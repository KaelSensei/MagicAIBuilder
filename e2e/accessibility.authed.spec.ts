import { test, expect, type Locator, type Page } from "@playwright/test";
import { openBuilder, seedPublicDeck } from "./helpers";

/** The button that starts a rename, inside the page's title. */
function deckNameButton(page: Page): Locator {
  return page.getByRole("heading", { level: 1 }).getByRole("button");
}

test("rename keeps keyboard focus and persists the deck title", async ({ page }) => {
  await openBuilder(page);
  await deckNameButton(page).click();
  const name = page.getByRole("textbox", { name: "Click to rename", exact: true });
  await expect(name).toBeFocused();
  await name.fill("Keyboard renamed deck");
  await name.press("Enter");
  await expect(page.getByRole("heading", { name: "Keyboard renamed deck" })).toBeVisible();
  // The field unmounts; focus goes back to the deck-name button, not to the page's top (I-37).
  await expect(deckNameButton(page)).toBeFocused();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Keyboard renamed deck" })).toBeVisible();
});

// In a browser, not jsdom: the field is removed while it has focus, and that must neither save
// the discarded name nor leave the single-key shortcuts off (I-37).
test("Escape out of a rename keeps the name, returns focus to it and turns the shortcuts back on", async ({
  page,
}) => {
  await openBuilder(page);
  const heading = page.getByRole("heading", { level: 1 });
  const savedName = (await heading.textContent()) ?? "";
  await deckNameButton(page).click();
  const name = page.getByRole("textbox", {
    name: "Click to rename",
    exact: true,
  });
  await name.fill("Discarded deck name");
  await name.press("Escape");
  await expect(heading).toHaveText(savedName);
  await expect(deckNameButton(page)).toBeFocused();
  await page.keyboard.press("?");
  await expect(
    page.getByRole("dialog", { name: "Keyboard Shortcuts" })
  ).toBeVisible();
});

test("report modal contains keyboard focus and restores it after dismissal", async ({ page, playwright, baseURL }) => {
  // Use a separate anonymous context so the signed-in viewer is not the owner.
  const request = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  const fixture = await seedPublicDeck(request, "accessibilityowner");
  await request.dispose();
  await page.goto(`/deck/${fixture.deckId}`);
  const trigger = page.getByRole("button", { name: "Report deck", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((element) => element.tagName === "DIALOG" && element.matches(":modal"))).toBe(true);
  await dialog.getByRole("button", { name: /close/i }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("button", { name: /submit report/i })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole("button", { name: /close/i }).click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
