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

test("names the cards that break Kaheera's rule, and says Yorion never fits a Commander deck", async ({
  page,
  seededDeck,
}, testInfo) => {
  const commander = {
    scryfallId: "00000000-0000-4000-8000-000000000831",
    name: "Arcades, the Strategist",
    typeLine: "Legendary Creature — Elder Dragon",
    cmc: 4,
    colorIdentity: ["G", "U", "W"],
    category: "commander",
    isCommander: true,
  };
  const beside = (scryfallId: string, name: string, colorIdentity: string[]) =>
    seededDeck.create({
      name,
      cards: [
        commander,
        {
          scryfallId,
          name,
          typeLine: "Legendary Creature",
          colorIdentity,
          category: "companion",
        },
      ],
    });
  const kaheera = await beside(
    "00000000-0000-4000-8000-000000000832",
    "Kaheera, the Orphanguard",
    ["G", "W"]
  );
  const yorion = await beside(
    "00000000-0000-4000-8000-000000000833",
    "Yorion, Sky Nomad",
    ["U", "W"]
  );
  await suppressOnboarding(page);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto(`/fr/builder/${kaheera}`);
  // Exact: the warning repeats these words.
  const rule = page.getByText(
    "Chaque carte de créature est un Chat, un Élémental, un Cauchemar, un Dinosaure ou une Bête",
    { exact: true }
  );
  await expect(rule).toBeVisible();
  const kaheeraRow = rule.locator("..");
  await expect(kaheeraRow).toContainText(
    "À vérifier : Arcades, the Strategist"
  );
  await kaheeraRow.screenshot({
    path: testInfo.outputPath("kaheera-390.png"),
    animations: "disabled",
  });

  await page.goto(`/fr/builder/${yorion}`);
  const size = page.getByText(
    "Au moins 20 cartes de plus que la taille de deck minimale",
    { exact: true }
  );
  await expect(size).toBeVisible();
  const yorionRow = size.locator("..");
  await expect(yorionRow).toContainText(
    "Ce compagnon n’est jamais utilisable ici"
  );
  await yorionRow.screenshot({
    path: testInfo.outputPath("yorion-390.png"),
    animations: "disabled",
  });
});
