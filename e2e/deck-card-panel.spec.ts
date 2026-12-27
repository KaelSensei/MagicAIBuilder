/**
 * The card panel beside the deck on a computer (I-37 requirements 6.1, 6.2 and
 * 6.4): opening it resizes the deck once, moving over the cards moves none of
 * them, which only a browser can measure, the keyboard fills it too, and it is
 * open again after a reload.
 *
 * @module e2e/deck-card-panel
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  settled,
  showDeckAs,
  suppressOnboarding,
  waitForBuilder,
  type DeckCardSeed,
  type DeckSeed,
} from "./helpers";

/** The image Scryfall serves for a printing. */
const imageOf = (id: string) =>
  `https://cards.scryfall.io/grid/front/${id[0]}/${id[1]}/${id}.webp`;

const spell = (card: Omit<DeckCardSeed, "imageUri">): DeckCardSeed => ({
  ...card,
  imageUri: imageOf(card.scryfallId),
});

const DECK: DeckSeed = {
  name: "Deck Card Panel",
  cards: [
    spell({
      scryfallId: "1be3ed47-072e-481a-b3d9-dc232ac4b24f",
      name: "Talrand, Sky Summoner",
      manaCost: "{2}{U}{U}",
      cmc: 4,
      typeLine: "Legendary Creature — Merfolk Wizard",
      oracleText:
        "Whenever you cast an instant or sorcery spell, create a 2/2 blue Drake creature token with flying.",
      colorIdentity: ["U"],
      category: "commander",
      price: 0.62,
      isCommander: true,
    }),
    spell({
      scryfallId: "8ee443cc-e17a-493b-9c93-1f9e141a30e4",
      name: "Sol Ring",
      manaCost: "{1}",
      cmc: 1,
      typeLine: "Artifact",
      oracleText: "{T}: Add {C}{C}.",
      category: "artifact",
      price: 1.64,
    }),
    spell({
      scryfallId: "6904ea20-e504-47da-95a0-08739fdde260",
      name: "Delver of Secrets // Insectile Aberration",
      manaCost: "{U}",
      cmc: 1,
      typeLine: "Creature — Human Wizard // Creature — Human Insect",
      oracleText:
        "At the beginning of your upkeep, look at the top card of your library. You may reveal that card. If an instant or sorcery card is revealed this way, transform this creature. // Flying",
      colorIdentity: ["U"],
      category: "creature",
      price: 0.33,
    }),
    spell({
      scryfallId: "4f616706-ec97-4923-bb1e-11a69fbaa1f8",
      name: "Counterspell",
      manaCost: "{U}{U}",
      cmc: 2,
      typeLine: "Instant",
      oracleText: "Counter target spell.",
      colorIdentity: ["U"],
      category: "instant",
      price: 3.67,
    }),
    spell({
      scryfallId: "dc69f960-68ba-4315-8146-6a7a82047503",
      name: "Ponder",
      manaCost: "{U}",
      cmc: 1,
      typeLine: "Sorcery",
      oracleText:
        "Look at the top three cards of your library, then put them back in any order. You may shuffle.\nDraw a card.",
      colorIdentity: ["U"],
      category: "sorcery",
      price: 2.41,
    }),
    spell({
      scryfallId: "1335d293-3dd2-4f13-bd2c-22181f4528ee",
      name: "Island",
      cmc: 0,
      quantity: 30,
      typeLine: "Basic Land — Island",
      oracleText: "({T}: Add {U}.)",
      colorIdentity: ["U"],
      category: "land",
    }),
  ],
};

const toggle = (page: Page): Locator =>
  page.getByRole("button", { name: "Card panel", exact: true });
const panel = (page: Page, name = "Card panel"): Locator =>
  page.getByRole("region", { name, exact: true });
/** The deck's row, tile or line of a card, from the start of its English name. */
const place = (page: Page, name: string): Locator =>
  page.locator("[data-deck-card]").filter({ hasText: name }).last();

/** Longer than the pointer rests on a card before its preview shows (`CardTooltip`: 300 ms). */
const PREVIEW_DELAY_MS = 500;
/** The card image that follows the pointer. */
const pointerPreview = (page: Page): Locator =>
  page.locator("body > div.fixed img");

/** The id a deck's row in the list carries, as the card does in every view. */
const idOf = (page: Page, name: string) =>
  place(page, name).getAttribute("data-deck-card");
const cardWithId = (page: Page, id: string | null | undefined): Locator =>
  page.locator(`[data-deck-card="${id}"]`);

/** Where each card of the deck is, in the order on screen. */
function places(page: Page): Promise<readonly string[]> {
  return page.locator("[data-deck-card]").evaluateAll((cards) =>
    cards.map((card) => {
      const { x, y, width, height } = card.getBoundingClientRect();
      return [x, y, width, height].map(Math.round).join(" ");
    })
  );
}

/** {@link places} once at rest: the rows slide to a new place. */
const settledPlaces = (page: Page): Promise<readonly string[]> =>
  settled(() => places(page));

async function openDeck(page: Page, deckId: string, path = "") {
  await suppressOnboarding(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${path}/builder/${deckId}`);
}

test.describe("The card panel", () => {
  test("shows the card under the pointer or the focus, moves nothing, and is open after a reload", async ({
    page,
    seededDeck,
  }) => {
    await page.clock.install();
    await openDeck(page, await seededDeck.create(DECK));
    await waitForBuilder(page);
    await showDeckAs(page, "list");
    await expect(panel(page)).toHaveCount(0);

    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
    await expect(panel(page)).toContainText("Point at a card of the deck");
    const atRest = await settledPlaces(page);

    await place(page, "Counterspell").hover();
    await expect(panel(page)).toContainText("Counter target spell.");
    await expect(panel(page)).toContainText("USD 3.67");
    await place(page, "Delver of Secrets").hover();
    await expect(
      panel(page).getByRole("heading", { name: "Insectile Aberration" })
    ).toBeAttached();
    await page.clock.fastForward(PREVIEW_DELAY_MS);

    await page.getByRole("button", { name: "Remove Ponder" }).focus();
    await expect(
      panel(page).getByRole("heading", { name: "Ponder" })
    ).toBeVisible();
    // The pointer still rests on Delver of Secrets, and the page has drawn since: with the panel
    // open, no preview came.
    await expect(pointerPreview(page)).toHaveCount(0);
    await expect(
      panel(page).getByRole("link", { name: "EDHREC" })
    ).toHaveAttribute("href", "https://edhrec.com/route/?cc=Ponder");
    expect(await places(page)).toEqual(atRest);

    await page.reload();
    await waitForBuilder(page);
    await expect(panel(page)).toBeVisible();
    // P closes it, from the page itself.
    await page.keyboard.press("p");
    await expect(panel(page)).toHaveCount(0);
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  });

  test("leaves the preview to the pointer while it is closed", async ({
    page,
    seededDeck,
  }) => {
    await page.clock.install();
    await openDeck(page, await seededDeck.create(DECK));
    await waitForBuilder(page);
    await showDeckAs(page, "list");
    await expect(panel(page)).toHaveCount(0);

    await place(page, "Counterspell").hover();
    await page.clock.fastForward(PREVIEW_DELAY_MS);

    await expect(pointerPreview(page)).toHaveCount(1);
  });

  test("shows a card in each view", async ({ page, seededDeck }) => {
    await openDeck(page, await seededDeck.create(DECK));
    await waitForBuilder(page);
    await toggle(page).click();
    await showDeckAs(page, "list");
    const spells = ["Counterspell", "Ponder"] as const;
    const ids = await Promise.all(spells.map((name) => idOf(page, name)));
    for (const view of ["grid", "stacks", "table", "text"] as const) {
      await showDeckAs(page, view);
      for (const [index, name] of spells.entries()) {
        await cardWithId(page, ids[index]).hover({ position: { x: 20, y: 8 } });
        await expect(panel(page).getByRole("heading", { name })).toBeVisible();
      }
    }
  });

  test("takes the place of the statistics under 1280 px, and leaves under 1024", async ({
    page,
    seededDeck,
  }) => {
    await openDeck(page, await seededDeck.create(DECK));
    await waitForBuilder(page);
    await showDeckAs(page, "list");
    const stats = page.getByRole("region", { name: "Deck details" });
    await toggle(page).click();
    await expect(panel(page)).toBeVisible();
    await expect(stats).toBeVisible();

    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(panel(page)).toBeVisible();
    await expect(stats).toBeHidden();
    const row = await place(page, "Counterspell").boundingBox();
    expect(row?.width).toBeGreaterThan(300);

    await toggle(page).click();
    await expect(stats).toBeVisible();
    await toggle(page).click();

    await page.setViewportSize({ width: 1000, height: 768 });
    await expect(panel(page)).toHaveCount(0);
    await expect(toggle(page)).toBeHidden();
  });

  for (const scheme of ["dark", "light"] as const) {
    test.describe(`in the ${scheme} theme`, () => {
      test.use({ colorScheme: scheme });

      test("speaks French", async ({ page, seededDeck }, testInfo) => {
        const deckId = await seededDeck.create(DECK);
        await page.addInitScript(() =>
          window.localStorage.setItem(
            "magic-ai-builder-theme",
            JSON.stringify({
              state: { theme: "dark", preference: "system" },
              version: 1,
            })
          )
        );
        await openDeck(page, deckId, "/fr");
        await page.getByRole("button", { name: "Fiche de la carte" }).click();
        await expect(panel(page, "Fiche de la carte")).toContainText(
          "Survolez une carte du deck"
        );
        for (const [view, name] of [
          ["list", "Counterspell"],
          ["grid", "Sol Ring"],
        ] as const) {
          await showDeckAs(page, "list", "fr");
          const id = await idOf(page, name);
          await showDeckAs(page, view, "fr");
          await cardWithId(page, id).hover({ position: { x: 60, y: 10 } });
          await expect(
            panel(page, "Fiche de la carte").getByRole("heading", { name })
          ).toBeVisible();
          await page.waitForLoadState("networkidle");
          await page.screenshot({
            path: testInfo.outputPath(`card-panel-fr-${view}-${scheme}.png`),
          });
        }
      });
    });
  }
});
