/**
 * Comparing two decks from My Decks, signed in: the panel loads both decks
 * through the real API and database and reads their prices.
 *
 * Signed in (`.authed.spec.ts`), because My Decks stays on its loading branch
 * without a client session (see `deck-list.authed.spec.ts`).
 *
 * @module e2e/deck-comparison
 */
import { test, expect } from "./fixtures";
import { fixtureCards } from "./helpers";

test.describe("Deck comparison (signed in)", () => {
  // I-08, AC-08-05: a card without a price used to add $0.00 without a word,
  // and a deck of such cards read $0.00.
  test("names the cards without a price, and says no price when a deck has none", async ({
    page,
    seededDeck,
  }) => {
    const [priced, unpriced] = fixtureCards(2);
    const partlyPriced = await seededDeck.create({
      name: "Comparison Partly Priced",
      cards: [{ ...priced, price: 2 }, unpriced],
    });
    const neverPriced = await seededDeck.create({
      name: "Comparison Never Priced",
      cards: [unpriced],
    });

    await page.goto("/decks");
    // By id: the account keeps decks of other runs, which may share a name.
    await page.getByLabel("First deck").selectOption(partlyPriced);
    await page.getByLabel("Second deck").selectOption(neverPriced);
    await page.getByRole("button", { name: "Compare decks" }).click();

    const estimatedPrice = page.getByText("Estimated price", { exact: true });
    await expect(estimatedPrice.locator("xpath=..")).toHaveText(
      "Estimated price$2.00 · 1 without price → no price"
    );
  });
});
