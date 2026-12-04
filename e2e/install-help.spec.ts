import { expect, test } from "@playwright/test";
import { suppressOnboarding } from "./helpers";

/**
 * The install help page (I-40 slice 3, requirement 2.5) opens without a
 * session, in English and in French, on the built app. The gate's test-mode
 * auth bypass lets every page through, so this spec does not prove the page
 * is public; `public-paths.test.ts` does.
 */
test("a signed-out visitor reads the install help in English and in French", async ({
  page,
}) => {
  await suppressOnboarding(page);

  await page.goto("/install");
  await expect(page).toHaveURL(/\/install$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Install MagicAIBuilder" })
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "Android, with Chrome" })
  ).toBeVisible();

  await page.goto("/fr/install");
  await expect(page).toHaveURL(/\/fr\/install$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Installer MagicAIBuilder" })
  ).toBeVisible();
});
