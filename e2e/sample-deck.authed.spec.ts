/**
 * A signed-in player with no deck opens a sample from My Decks: a new deck of
 * their own, kept by the account (I-39 requirements 4.1 to 4.3).
 *
 * The deck listing is answered empty here, because the account keeps decks of
 * other tests; the creation and the deck read back are the real API's.
 *
 * @module e2e/sample-deck.authed
 */
import { expect, test } from "./fixtures";
import { suppressOnboarding, visibleText, waitForBuilder } from "./helpers";

test("a player opens a sample from an empty My Decks, and the account keeps it", async ({
  page,
  seededDeck,
}) => {
  await suppressOnboarding(page);
  await page.route(/\/api\/decks(\?.*)?$/, (route) =>
    route.request().method() === "GET"
      ? route.fulfill({ json: { decks: [], total: 0, page: 0, limit: 20 } })
      : route.fallback()
  );
  await page.goto("/decks");

  await page
    .getByRole("region", { name: "Start building" })
    .getByRole("button", { name: "Sample: Tramplesaurus Rex" })
    .click();

  await expect(page).toHaveURL(/\/builder\/(?!guest)[^/]+$/);
  const deckId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  seededDeck.adopt(deckId);
  await page.reload();
  await waitForBuilder(page);
  await expect(
    page.getByRole("heading", { name: "Tramplesaurus Rex (sample)" })
  ).toBeVisible();
  await expect(visibleText(page, /^100\s*\/\s*100/).first()).toBeVisible();
  await expect(
    visibleText(page, "Ghalta, Primal Hunger").first()
  ).toBeVisible();
});
