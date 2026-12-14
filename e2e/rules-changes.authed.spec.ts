/**
 * `/rules/changes` for a signed-in player: their own deck is listed with the reason (I-48 slice 4) and its estimated bracket before and after (slice 5),
 * and the deck, stored with an outdated flag, reads as the rules stand today (I-48 slice 2).
 *
 * The deck is seeded with Mana Drain and no Game Changer flag (the column default), as a deck saved before
 * 2026-12-14 holds it.
 *
 * @module e2e/rules-changes
 */
import { test, expect } from "./fixtures";
import { suppressOnboarding } from "./helpers";

test("lists the player's deck that an announcement touched, and opens it", async ({
  page,
  seededDeck,
}, testInfo) => {
  const name = `Rules Changes ${testInfo.testId}`;
  const deckId = await seededDeck.create({
    name,
    cards: [
      {
        scryfallId: "00000000-0000-4000-8000-000000000801",
        name: "Mana Drain",
      },
    ],
  });
  await suppressOnboarding(page);

  await page.goto("/rules/changes");
  const deck = page
    .getByRole("region", { name: "Your decks" })
    .getByRole("listitem")
    .filter({ hasText: name });
  await expect(deck).toContainText("New Game Changers (1): Mana Drain");
  // One Game Changer puts a deck in bracket 3 at least (I-48 slice 5).
  await expect(deck).toContainText(
    "Estimated bracket: 1 before this change, 3 now."
  );
  await testInfo.attach("your-decks", {
    body: await page.screenshot(),
    contentType: "image/png",
  });

  const stored = await page.request.get(`/api/decks/${deckId}`);
  expect(await stored.json()).toMatchObject({
    cards: [{ name: "Mana Drain", isGameChanger: true }],
  });

  await deck.getByRole("link", { name }).click();
  await page.waitForURL(`**/builder/${deckId}`);
});
