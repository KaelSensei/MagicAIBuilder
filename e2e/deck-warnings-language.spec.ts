/**
 * The builder tells a French player what is wrong with the deck in French: the warnings under the
 * bracket badge and the companion's row (I-04 AC-04-07).
 *
 * @module e2e/deck-warnings-language
 */
import { test, expect } from "./fixtures";
import { suppressOnboarding } from "./helpers";

test("words the deck's warnings and its companion's rule in French, on a phone too", async ({
  page,
  seededDeck,
}, testInfo) => {
  const deckId = await seededDeck.create({
    name: "Avertissements",
    cards: [
      {
        scryfallId: "00000000-0000-4000-8000-000000000821",
        name: "Isamaru, Hound of Konda",
        typeLine: "Legendary Creature — Dog",
        cmc: 1,
        colorIdentity: ["W"],
        category: "commander",
        isCommander: true,
      },
      {
        scryfallId: "00000000-0000-4000-8000-000000000822",
        name: "Lurrus of the Dream-Den",
        typeLine: "Legendary Creature — Cat Nightmare",
        cmc: 3,
        colorIdentity: ["W", "B"],
        category: "companion",
      },
      {
        scryfallId: "00000000-0000-4000-8000-000000000823",
        name: "Sun Titan",
        typeLine: "Creature — Giant",
        cmc: 6,
        colorIdentity: ["W"],
        category: "creature",
      },
    ],
  });
  await suppressOnboarding(page);
  await page.goto(`/fr/builder/${deckId}`);

  // Exact: the warnings repeat these words.
  const rule = page.getByText(
    "Valeur de mana de 2 ou moins sur chaque carte de permanent",
    { exact: true }
  );
  const broken =
    "Le compagnon demande une valeur de mana de 2 ou moins sur chaque carte de permanent. À vérifier : Sun Titan";
  await expect(rule).toBeVisible();
  const legality = page.getByRole("alert", { name: "Erreurs de légalité" });
  await expect(legality.getByText(broken)).toBeVisible();
  const strategy = page.getByRole("region", {
    name: "Suggestions stratégiques",
  });
  await expect(
    strategy.getByText(/^Peu de terrains \(0\) : 33 à 38 recommandés$/)
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(rule).toBeVisible();
  await rule.locator("..").screenshot({
    path: testInfo.outputPath("companion-390.png"),
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Stats", exact: true }).click();
  await legality.scrollIntoViewIfNeeded();
  await expect(legality).toBeVisible();
  await legality.locator("..").screenshot({
    path: testInfo.outputPath("warnings-390.png"),
    animations: "disabled",
  });
});
