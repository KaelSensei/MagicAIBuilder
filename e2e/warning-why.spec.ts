/**
 * The "Why?" of a deck warning (I-27 slices 2 to 5): the rule behind the warning opens in its
 * place, with its number or its dated source, and the deck stays where it is.
 *
 * Both cards of `OFF_COLOUR_DECK` are recorded printings the Scryfall stand-in calls legal in Commander, so the red
 * card is reported for its colour alone, in the alert above the card list.
 *
 * @module e2e/warning-why
 */
import { test, expect } from "./fixtures";
import {
  type DeckSeed,
  deckCardRow,
  openDeckInListView,
  showPhoneStatistics,
  suppressOnboarding,
} from "./helpers";

const OFF_COLOUR_DECK: DeckSeed = {
  name: "Rouge chez les bleus",
  cards: [
    {
      scryfallId: "1be3ed47-072e-481a-b3d9-dc232ac4b24f",
      name: "Talrand, Sky Summoner",
      typeLine: "Legendary Creature — Merfolk Wizard",
      colorIdentity: ["U"],
      category: "commander",
      isCommander: true,
    },
    {
      scryfallId: "7673784e-db4b-43a1-8d55-1bb9fc1e284f",
      name: "Lightning Bolt",
      typeLine: "Instant",
      colorIdentity: ["R"],
      category: "removal",
    },
  ],
};

test("explains why a card is outside the commander's colors, with the rule, beside the deck", async ({
  page,
  context,
  seededDeck,
}) => {
  const deckId = await seededDeck.create(OFF_COLOUR_DECK);
  await openDeckInListView(page, deckId);
  const deckUrl = page.url();
  const alert = page.getByRole("region", { name: "Color identity violations" });

  await page.getByRole("button", { name: "Toggle deck warnings" }).click();
  const why = alert.getByRole("button", { name: "Why? Color identity" });
  await why.focus();
  await page.keyboard.press("Enter");

  await expect(
    alert.getByText(/^A card's color identity is the colors/)
  ).toBeVisible();
  await expect(why).toBeFocused();
  await expect(
    alert.getByText("Comprehensive Rules of November 6, 2026")
  ).toBeVisible();

  const opened = context.waitForEvent("page");
  await alert.getByRole("link", { name: /^Rule 903\.4 / }).click();
  const rules = await opened;
  await expect(rules.locator("#rule-903-4")).toContainText(
    "The Commander variant uses color identity"
  );
  await rules.close();

  expect(page.url()).toBe(deckUrl);
  await expect(deckCardRow(page, "Lightning Bolt")).toBeVisible();
  await why.click();
  await expect(why).toHaveAttribute("aria-expanded", "false");
});

for (const width of [1280, 360]) {
  test(`explains it in French at ${width} px, within the screen`, async ({
    page,
    seededDeck,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 800 });
    const deckId = await seededDeck.create(OFF_COLOUR_DECK);
    await suppressOnboarding(page);
    await page.goto(`/fr/builder/${deckId}`);

    await page
      .getByRole("button", { name: "Afficher/masquer les avertissements" })
      .click();
    const alert = page.getByRole("region", {
      name: "Violations d’identité de couleur",
    });
    const why = alert.getByRole("button", {
      name: "Pourquoi ? Identité couleur",
    });
    if (width === 360) {
      const box = await why.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
    await why.click();

    await expect(
      alert.getByText(/^L’identité couleur d’une carte réunit/)
    ).toBeVisible();
    await expect(
      alert.getByRole("link", { name: /^Règle 903\.5c / })
    ).toBeVisible();
    await expect(
      alert.getByText("Règles complètes du 6 novembre 2026")
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^Principal \(/ })
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(width);
    await page.screenshot({
      path: testInfo.outputPath(`why-fr-${width}.png`),
      animations: "disabled",
    });
  });
}

/** Three Game Changers, one of them Permanent Fast Mana: Bracket 4 at least, over the target of 3. */
const GAME_CHANGER_DECK: DeckSeed = {
  name: "Au-dessus de la cible",
  cards: ["Cyclonic Rift", "Drannith Magistrate", "Mana Vault"].map(
    (name, index) => ({
      scryfallId: `00000000-0000-4000-8000-00000000084${index}`,
      name,
    })
  ),
};

for (const width of [1280, 360]) {
  test(`explains a Game Changer and the target bracket in French at ${width} px`, async ({
    page,
    seededDeck,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 800 });
    const deckId = await seededDeck.create(GAME_CHANGER_DECK);
    await suppressOnboarding(page);
    await page.goto(`/fr/builder/${deckId}`);
    if (width === 360) {
      await showPhoneStatistics(page, "fr");
    }

    const strategy = page.getByRole("region", {
      name: "Suggestions stratégiques",
    });
    const whyTarget = strategy.getByRole("button", {
      name: "Pourquoi ? Bracket cible",
    });
    await whyTarget.click();
    await expect(
      strategy.getByText(/Votre cible est celui que vous avez choisi/)
    ).toBeVisible();
    await expect(
      strategy.getByRole("link", {
        name: /^Wizards of the Coast, mise à jour bêta .+ 14 décembre 2026/,
      })
    ).toHaveAttribute(
      "href",
      /commander-brackets-beta-update-december-14-2026/
    );
    await strategy.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: testInfo.outputPath(`why-target-fr-${width}.png`),
      animations: "disabled",
    });
    await whyTarget.click();

    // The badge under the panel counts the same cards: its "Why?" is the last one.
    const whyGameChangers = page
      .getByRole("button", { name: "Pourquoi ? Game Changers" })
      .last();
    if (width === 360) {
      const box = await whyGameChangers.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
    await whyGameChangers.click();
    const limits = page.getByText(/le Bracket 3 jusqu’à 3, le Bracket 4/);
    await expect(limits).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(width);
    await limits.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: testInfo.outputPath(`why-game-changers-fr-${width}.png`),
      animations: "disabled",
    });
  });
}
