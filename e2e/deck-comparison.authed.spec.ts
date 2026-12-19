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

  // I-08, US-08-14-02: a section's list had to be copied by hand.
  test("copies each section as text, the quantity and the name of its cards", async ({
    context,
    page,
    seededDeck,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const [shared, onlyFirst, onlySecond] = fixtureCards(3);
    const first = await seededDeck.create({
      name: "Comparison Copy First",
      cards: [shared, { ...onlyFirst, price: 2 }],
    });
    const second = await seededDeck.create({
      name: "Comparison Copy Second",
      cards: [shared, onlySecond],
    });

    await page.goto("/decks");
    await page.getByLabel("First deck").selectOption(first);
    await page.getByLabel("Second deck").selectOption(second);
    await page.getByRole("button", { name: "Compare decks" }).click();

    for (const [section, card] of [
      ["Copy the cards only in the first deck", onlyFirst],
      ["Copy the cards only in the second deck", onlySecond],
      ["Copy the cards in both decks", shared],
    ] as const) {
      const copy = page.getByRole("button", { name: section });
      await copy.click();
      // The confirmation replaces the button's name until it wears off.
      await expect(copy).toHaveCount(0);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        `1 ${card.name}`
      );
    }
  });
});
