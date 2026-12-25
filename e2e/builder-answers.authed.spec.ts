/**
 * Two answers the builder reads with code that arrives beside them, so that
 * its first load goes without it (I-71 slice 7): the combo lookup, with Try
 * again when it fails, and an AI suggestion refused for the month.
 *
 * Both routes are answered here: Commander Spellbook and the model providers
 * are not called.
 *
 * @module e2e/builder-answers.authed
 */
import { expect, test } from "./fixtures";
import {
  fixtureCards,
  suppressOnboarding,
  waitForBuilder,
  type DeckCardSeed,
} from "./helpers";

const COMMANDER: DeckCardSeed = {
  scryfallId: "00000000-0000-4000-8000-000000000911",
  name: "Fixture Commander",
  category: "commander",
  isCommander: true,
};

const COMBO = {
  id: "1-2",
  cards: ["Fixture Card 0", "Fixture Card 1"],
  effects: ["Infinite mana"],
  description: "Tap the first card, untap it with the second.",
  isInfinite: true,
  prerequisites: { otherPieces: [], conditions: [], manaNeeded: "" },
  startZones: {},
  standaloneResults: [],
  manaValueNeeded: 3,
  bracketTag: null,
};

test("the builder lists the deck's combos once Try again finds them, and says when AI suggestions are used up", async ({
  page,
  seededDeck,
}) => {
  let lookups = 0;
  await page.route("**/api/combos", async (route) => {
    lookups += 1;
    await route.fulfill(
      lookups === 1
        ? { status: 502, json: { error: "Combo lookup unavailable" } }
        : { json: { combos: [COMBO] } }
    );
  });
  await page.route("**/api/ai/suggest", (route) =>
    route.fulfill({
      status: 429,
      json: {
        error: "Monthly AI allowance used up",
        code: "allowance_exhausted",
        route: "suggest",
        limit: 20,
        resetsAt: "2027-01-01T00:00:00.000Z",
      },
    })
  );
  const deckId = await seededDeck.create({
    name: "Answers",
    cards: [COMMANDER, ...fixtureCards(10)],
  });
  await suppressOnboarding(page);
  await page.goto(`/builder/${deckId}`);
  await waitForBuilder(page);

  await test.step("a failed lookup offers Try again, which lists the combo", async () => {
    await expect(
      page.getByText(/Commander Spellbook could not be reached/)
    ).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText(COMBO.description)).toBeVisible();
  });

  await test.step("a refused suggestion says why", async () => {
    await page.getByRole("button", { name: "Analyze Deck" }).click();
    await expect(
      page.getByText(/Monthly AI suggestions used up \(20\)/)
    ).toBeVisible();
  });
});
